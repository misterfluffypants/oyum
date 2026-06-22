import os

os.environ.setdefault("PYTORCH_CUDA_ALLOC_CONF", "max_split_size_mb:256")

import argparse
import json
import random
import time
import ctypes
from datetime import datetime

import numpy as np
import pandas as pd
import torch
import torch.nn.functional as F
from torch.utils.data import Dataset, DataLoader
from PIL import Image
from diffusers import (
    AutoencoderKL,
    DDPMScheduler,
    UNet2DConditionModel,
)
from transformers import CLIPTokenizer, CLIPTextModel, CLIPTextModelWithProjection
from peft import LoraConfig, get_peft_model
import safetensors.torch

# ---- paths ----
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)
DATA_DIR = os.path.join(PROJECT_ROOT, "data")
ANNOTATIONS_CSV = os.path.join(DATA_DIR, "annotations.csv")
BACKEND_MODELS = os.path.join(PROJECT_ROOT, "backend", "models")

# ---- hyperparams ----
SEED = 42
BASE_MODEL = "stabilityai/stable-diffusion-xl-base-1.0"
LORA_RANK = 16
LORA_ALPHA = 16
LEARNING_RATE = 5e-5
NUM_EPOCHS = 2
BATCH_SIZE = 1
GRAD_ACCUM = 4
IMAGE_SIZE = 512
CONFIDENCE_THRESHOLD = 0.85
MAX_TOKEN_LEN = 77
OUTPUT_FILE = "OTM-1.safetensors"

# set all seeds up front
random.seed(SEED)
np.random.seed(SEED)
torch.manual_seed(SEED)
if torch.cuda.is_available():
    torch.cuda.manual_seed_all(SEED)
    torch.backends.cudnn.deterministic = True

torch.set_num_threads(4)
torch.set_num_interop_threads(2)


def get_image_type(filename):
    stem = os.path.splitext(os.path.basename(filename))[0]
    if stem.endswith("_main"):
        return "main"
    if "_piece" in stem:
        return "piece"
    return "motif"


def get_textile_type(object_application):
    apps = str(object_application).lower()
    if "shyrdak" in apps:
        return "shyrdak felt carpet"
    if "tush_kiyiz" in apps:
        return "tush kiyiz embroidered wall hanging"
    return "Kyrgyz ornament"


def build_prompt(row):
    img_type = get_image_type(row["image_filename"])
    textile = get_textile_type(row["object_application"])
    kyrgyz = row["kyrgyz_name"]
    english = row["english_translation"]
    visual = row["visual_description"]
    colors = row["color_palette"]
    comp = row["composition_type"]

    if img_type == "main":
        prompt = (
            f"full composition {textile} featuring {kyrgyz} ({english}) pattern, "
            f"{visual}, {colors} color palette, traditional Kyrgyz ornamental art"
        )
    elif img_type == "piece":
        prompt = (
            f"detail fragment of {kyrgyz} ({english}) motif from {textile}, "
            f"{visual}, {colors} colors"
        )
    else:
        # standalone motif — most of the dataset
        prompt = (
            f"{kyrgyz} ({english}) Kyrgyz ornamental motif, "
            f"{visual}, {colors} colors, {comp} composition, {textile}"
        )

    return prompt


class OrnamentDataset(Dataset):
    def __init__(self, df, tokenizer_1, tokenizer_2, size=IMAGE_SIZE):
        self.tokenizer_1 = tokenizer_1
        self.tokenizer_2 = tokenizer_2
        self.size = size

        # pre-validate images — drop corrupt/missing files before training starts
        valid = []
        for _, row in df.iterrows():
            p = os.path.join(DATA_DIR, row["image_filename"])
            try:
                with Image.open(p) as im:
                    im.convert("RGB")  # force full decode to catch truncated files
                valid.append(row)
            except Exception as e:
                print(f"[dataset] skipping bad image {os.path.basename(p)}: {e}")
        self.df = pd.DataFrame(valid).reset_index(drop=True)
        print(f"[dataset] {len(self.df)} valid samples (dropped {len(df) - len(self.df)})")

    def __len__(self):
        return len(self.df)

    def __getitem__(self, idx):
        row = self.df.iloc[idx]

        # load and preprocess image
        img_path = os.path.join(DATA_DIR, row["image_filename"])
        img = Image.open(img_path).convert("RGB")
        img = img.resize((self.size, self.size), Image.LANCZOS)
        arr = np.array(img).astype(np.float32) / 255.0
        arr = (arr - 0.5) / 0.5  # normalize to [-1, 1]
        pixel_values = torch.tensor(arr).permute(2, 0, 1)  # HWC -> CHW

        prompt = build_prompt(row)

        # tokenize for both sdxl text encoders
        tok1 = self.tokenizer_1(
            prompt,
            padding="max_length",
            truncation=True,
            max_length=MAX_TOKEN_LEN,
            return_tensors="pt",
        )
        tok2 = self.tokenizer_2(
            prompt,
            padding="max_length",
            truncation=True,
            max_length=MAX_TOKEN_LEN,
            return_tensors="pt",
        )

        return {
            "pixel_values": pixel_values,
            "input_ids_1": tok1.input_ids.squeeze(0),
            "input_ids_2": tok2.input_ids.squeeze(0),
            "prompt": prompt,  # keep for debug prints
        }


def main():
    parser = argparse.ArgumentParser(description="Fine-tune SDXL LoRA on Kyrgyz ornament dataset")
    parser.add_argument("--output", default=OUTPUT_FILE, help="output .safetensors filename (e.g. 'OTM-1.safetensors')")
    args = parser.parse_args()
    output_file = args.output

    try:
        BELOW_NORMAL_PRIORITY_CLASS = 0x00004000
        handle = ctypes.windll.kernel32.GetCurrentProcess()
        ctypes.windll.kernel32.SetPriorityClass(handle, BELOW_NORMAL_PRIORITY_CLASS)
        print("[train] process priority set to BELOW_NORMAL")
    except Exception as _e:
        print(f"[train] could not set process priority: {_e}")

    device = "cuda" if torch.cuda.is_available() else "cpu"
    dtype = torch.float16 if device == "cuda" else torch.float32
    print(f"[train] device={device}  dtype={dtype}")
    if device == "cpu":
        print("[train] WARNING: no CUDA, training on CPU will be very slow")

    # load and filter annotations
    df = pd.read_csv(ANNOTATIONS_CSV)
    print(f"[train] total annotations: {len(df)}")
    df = df[df["confidence"] >= CONFIDENCE_THRESHOLD].copy()
    print(f"[train] after confidence filter (>={CONFIDENCE_THRESHOLD}): {len(df)}")

    # quick sanity check — print a few prompts so we know it looks right
    print("[train] sample prompts:")
    for i in range(min(3, len(df))):
        row = df.iloc[i]
        print(f"  [{get_image_type(row['image_filename'])}] {build_prompt(row)[:100]}...")

    # tokenizers
    print("[train] loading tokenizers...")
    tokenizer_1 = CLIPTokenizer.from_pretrained(BASE_MODEL, subfolder="tokenizer")
    tokenizer_2 = CLIPTokenizer.from_pretrained(BASE_MODEL, subfolder="tokenizer_2")

    dataset = OrnamentDataset(df, tokenizer_1, tokenizer_2)
    loader = DataLoader(dataset, batch_size=BATCH_SIZE, shuffle=True, num_workers=0)

    # vae — frozen, just for encoding images
    print("[train] loading VAE...")
    vae = AutoencoderKL.from_pretrained(BASE_MODEL, subfolder="vae", torch_dtype=dtype)
    vae = vae.to(device)
    vae.requires_grad_(False)
    vae.eval()

    # text encoders — frozen
    print("[train] loading text encoders...")
    text_enc_1 = CLIPTextModel.from_pretrained(
        BASE_MODEL, subfolder="text_encoder", torch_dtype=dtype
    )
    text_enc_2 = CLIPTextModelWithProjection.from_pretrained(
        BASE_MODEL, subfolder="text_encoder_2", torch_dtype=dtype
    )
    text_enc_1 = text_enc_1.to(device)
    text_enc_2 = text_enc_2.to(device)
    text_enc_1.requires_grad_(False)
    text_enc_2.requires_grad_(False)
    text_enc_1.eval()
    text_enc_2.eval()

    # unet with lora — only trainable part
    print("[train] loading UNet and applying LoRA...")
    unet = UNet2DConditionModel.from_pretrained(
        BASE_MODEL, subfolder="unet", torch_dtype=dtype
    )
    lora_config = LoraConfig(
        r=LORA_RANK,
        lora_alpha=LORA_ALPHA,
        target_modules=["to_q", "to_k", "to_v", "to_out.0"],
        lora_dropout=0.0,
        bias="none",
    )
    unet = get_peft_model(unet, lora_config)
    unet = unet.to(device)
    unet.train()

    trainable = sum(p.numel() for p in unet.parameters() if p.requires_grad)
    total = sum(p.numel() for p in unet.parameters())
    print(f"[train] trainable params: {trainable:,} / {total:,}  ({100*trainable/total:.3f}%)")

    noise_scheduler = DDPMScheduler.from_pretrained(BASE_MODEL, subfolder="scheduler")

    optimizer = torch.optim.AdamW(
        [p for p in unet.parameters() if p.requires_grad],
        lr=LEARNING_RATE,
        weight_decay=1e-2,
    )
    scaler = torch.cuda.amp.GradScaler(enabled=(device == "cuda"))
    if device == "cuda":
        # cap VRAM at 85% — leaves headroom so full VRAM doesn't cause system thrash
        torch.cuda.set_per_process_memory_fraction(0.85)

    # training loop
    print(f"[train] starting {NUM_EPOCHS} epochs, {len(loader)} batches each")
    global_step = 0
    for epoch in range(NUM_EPOCHS):
        epoch_loss = 0.0
        n_ok = 0
        optimizer.zero_grad()

        for batch_idx, batch in enumerate(loader):
            try:
                pixel_values = batch["pixel_values"].to(device, dtype=dtype)
                input_ids_1 = batch["input_ids_1"].to(device)
                input_ids_2 = batch["input_ids_2"].to(device)
                bsz = pixel_values.shape[0]

                # encode to latent space
                with torch.no_grad():
                    latents = vae.encode(pixel_values).latent_dist.sample()
                    latents = latents * vae.config.scaling_factor

                # random noise and timesteps
                noise = torch.randn_like(latents)
                t = torch.randint(
                    0,
                    noise_scheduler.config.num_train_timesteps,
                    (bsz,),
                    device=device,
                ).long()
                noisy_latents = noise_scheduler.add_noise(latents, noise, t)

                # text embeddings for sdxl (needs penultimate hidden states + pooled)
                with torch.no_grad():
                    out1 = text_enc_1(input_ids_1, output_hidden_states=True)
                    out2 = text_enc_2(input_ids_2, output_hidden_states=True)
                    # sdxl concatenates hidden states from both encoders
                    hidden_1 = out1.hidden_states[-2]   # (B, 77, 768)
                    hidden_2 = out2.hidden_states[-2]   # (B, 77, 1280)
                    text_embeds = torch.cat([hidden_1, hidden_2], dim=-1)  # (B, 77, 2048)
                    pooled = out2[0]  # (B, 1280) pooled output from enc2

                # sdxl extra conditioning — original size, crop top-left, target size
                add_time_ids = torch.tensor(
                    [[IMAGE_SIZE, IMAGE_SIZE, 0, 0, IMAGE_SIZE, IMAGE_SIZE]] * bsz,
                    device=device,
                    dtype=dtype,
                )
                added_cond_kwargs = {"text_embeds": pooled, "time_ids": add_time_ids}

                # forward pass through unet
                with torch.cuda.amp.autocast(enabled=(device == "cuda")):
                    pred = unet(
                        noisy_latents,
                        t,
                        encoder_hidden_states=text_embeds,
                        added_cond_kwargs=added_cond_kwargs,
                    ).sample
                    loss = F.mse_loss(pred.float(), noise.float())
                    loss_scaled = loss / GRAD_ACCUM

                scaler.scale(loss_scaled).backward()

                epoch_loss += loss.item()
                n_ok += 1
                global_step += 1
                time.sleep(0.005)  # yield CPU to OS each batch

                # gradient accumulation step
                if global_step % GRAD_ACCUM == 0:
                    scaler.unscale_(optimizer)
                    torch.nn.utils.clip_grad_norm_(
                        [p for p in unet.parameters() if p.requires_grad], 1.0
                    )
                    scaler.step(optimizer)
                    scaler.update()
                    optimizer.zero_grad()
                    # flush GPU queue and give the driver time to breathe - prevents TDR crash
                    if device == "cuda":
                        torch.cuda.synchronize()
                        time.sleep(0.1)

                if batch_idx % 20 == 0:
                    print(
                        f"[train] epoch {epoch+1}/{NUM_EPOCHS}  "
                        f"step {batch_idx}/{len(loader)}  "
                        f"loss={loss.item():.4f}"
                    )

            except torch.cuda.OutOfMemoryError:
                print(f"[train] OOM on batch {batch_idx}, skipping. try lowering IMAGE_SIZE or BATCH_SIZE")
                torch.cuda.empty_cache()
                optimizer.zero_grad()
                continue
            except Exception as e:
                print(f"[train] error on batch {batch_idx}: {e}")
                continue

        avg = epoch_loss / max(n_ok, 1)
        print(f"[train] epoch {epoch+1} done  avg_loss={avg:.4f}  processed={n_ok}/{len(loader)}")

    print("[train] training complete!")

    # save lora weights only (not full unet)
    print("[train] extracting LoRA weights...")
    lora_state = {}
    for name, param in unet.named_parameters():
        if "lora_" in name:
            lora_state[name] = param.data.cpu().float()
    print(f"[train] {len(lora_state)} LoRA tensors to save")

    dest = os.path.join(BACKEND_MODELS, output_file)
    safetensors.torch.save_file(lora_state, dest)
    print(f"[train] saved to {dest}")

    # write metadata
    meta = {
        "model_type": "sdxl_lora",
        "base_model": BASE_MODEL,
        "lora_rank": LORA_RANK,
        "lora_alpha": LORA_ALPHA,
        "target_modules": ["to_q", "to_k", "to_v", "to_out.0"],
        "training_images": int(len(df)),
        "epochs": NUM_EPOCHS,
        "image_size": IMAGE_SIZE,
        "learning_rate": LEARNING_RATE,
        "confidence_threshold": CONFIDENCE_THRESHOLD,
        "trained_at": datetime.now().isoformat(),
        "output_file": output_file,
    }
    meta_path = os.path.join(BACKEND_MODELS, "metadata.json")
    with open(meta_path, "w") as f:
        json.dump(meta, f, indent=2)
    print(f"[train] metadata written to {meta_path}")
    print("[train] all done!")


if __name__ == "__main__":
    main()