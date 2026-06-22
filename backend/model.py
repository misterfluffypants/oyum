import os
import torch

# Cap CPU threads at import time — must happen before any parallel ops,
# including interop threads that coordinate CPU↔GPU during inference.
_n_threads = max(1, (os.cpu_count() or 4) - 2)
torch.set_num_threads(_n_threads)
torch.set_num_interop_threads(max(1, _n_threads // 2))

# TF32 speeds up matrix ops ~3-10× on Ampere/Ada GPUs (RTX 30xx/40xx).
torch.backends.cuda.matmul.allow_tf32 = True
torch.backends.cudnn.allow_tf32 = True
torch.backends.cudnn.benchmark = False  # avoid CPU spikes from algorithm search

from diffusers import (
    StableDiffusionXLPipeline,
    DPMSolverMultistepScheduler,
)

_MODELS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models")


def _vram_gb() -> float:
    if torch.cuda.is_available():
        return torch.cuda.get_device_properties(0).total_memory / 1e9
    return 0.0


class ModelManager:
    def __init__(self):
        self.pipe           = None
        self.image_size     = 1024
        self.fast_mode      = False
        self.use_cuda       = False
        self._lora_files    = {}   # name -> filepath, discovered at startup
        self._current_model = None

    # ── main load ─────────────────────────────────────────────────────────────

    def load(self):
        use_cuda = torch.cuda.is_available()
        self.use_cuda = use_cuda
        dtype    = torch.float16 if use_cuda else torch.float32
        vram     = _vram_gb()

        print(f"[model] device={'cuda' if use_cuda else 'cpu'}  vram={vram:.1f}GB  dtype={dtype}")
        if not use_cuda:
            print("[model] WARNING: CUDA not available — generation will be very slow on CPU.")
            print(f"[model]   torch.__version__  = {torch.__version__}")
            print(f"[model]   torch.version.cuda = {torch.version.cuda}")
            print("[model]   If you have an NVIDIA GPU, reinstall PyTorch with CUDA support:")
            print("[model]   pip install torch torchvision --index-url https://download.pytorch.org/whl/cu121")

        # base pipeline
        kwargs = dict(torch_dtype=dtype, use_safetensors=True)
        if use_cuda:
            kwargs["variant"] = "fp16"

        pipe = StableDiffusionXLPipeline.from_pretrained(
            "stabilityai/stable-diffusion-xl-base-1.0",
            **kwargs,
        )

        # discover LoRA files — do NOT load them yet (lazy loading on first use)
        if os.path.isdir(_MODELS_DIR):
            self._lora_files = {
                os.path.splitext(f)[0]: os.path.join(_MODELS_DIR, f)
                for f in sorted(f for f in os.listdir(_MODELS_DIR) if f.endswith(".safetensors"))
            }
        if self._lora_files:
            names = list(self._lora_files.keys())
            print(f"[model] Found {len(names)} LoRA(s): {names}")
        else:
            print("[model] WARNING: no .safetensors found — running base model.")

        # Load the default LoRA on CPU now so the first generation is pure inference.
        # Doing this before pipe.to("cuda") means the fused weights move to GPU in one
        # clean transfer instead of being loaded mid-generation.
        if self._lora_files:
            first_name = next(iter(self._lora_files))
            print(f"[model] Loading default LoRA: {first_name} ...")
            pipe.load_lora_weights(self._lora_files[first_name])
            pipe.fuse_lora()
            pipe.unload_lora_weights()
            self._current_model = first_name
            print(f"[model] Default LoRA ready: {first_name}")

        # pick memory strategy by vram
        if use_cuda:
            if vram >= 16:
                pipe = pipe.to("cuda")
                pipe.enable_attention_slicing()
                pipe.enable_vae_slicing()
                self.image_size = 1024
                self.fast_mode  = False
                pipe.scheduler  = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config, use_karras_sigmas=True)
            elif vram >= 8:
                pipe.enable_model_cpu_offload()
                pipe.enable_vae_slicing()
                self.image_size = 768
                self.fast_mode  = False
                pipe.scheduler  = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config, use_karras_sigmas=True)
            elif vram >= 4:
                pipe.enable_model_cpu_offload()
                pipe.enable_attention_slicing(1)
                pipe.enable_vae_slicing()
                pipe.enable_vae_tiling()
                self.image_size = 768
                self.fast_mode  = True
                pipe.scheduler  = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config, use_karras_sigmas=True)
            else:
                pipe.enable_sequential_cpu_offload()
                pipe.enable_attention_slicing(1)
                pipe.enable_vae_slicing()
                pipe.enable_vae_tiling()
                self.image_size = 512
                self.fast_mode  = True
                pipe.scheduler  = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config, use_karras_sigmas=True)
        else:
            pipe = pipe.to("cpu")
            pipe.enable_attention_slicing(1)
            pipe.enable_vae_slicing()
            pipe.enable_vae_tiling()
            self.image_size = 512
            self.fast_mode  = True
            pipe.scheduler  = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config, use_karras_sigmas=True)

        self.pipe = pipe
        print(f"[model] Ready. output_size={self.image_size}px  fast_mode={self.fast_mode}")
        print("[model] LoRAs will be applied on first use (lazy loading).")

    # ── runtime model switching ───────────────────────────────────────────────

    def set_model(self, name: str):
        """Switch the active LoRA adapter by name. Loads and fuses the LoRA lazily on first use."""
        if not name or name not in self._lora_files:
            return
        if name == self._current_model:
            return

        print(f"[model] Lazy-loading LoRA: {name} ...")
        # Restore base weights before applying a new LoRA
        if self._current_model is not None:
            self.pipe.unfuse_lora()
            self.pipe.unload_lora_weights()
        self.pipe.load_lora_weights(self._lora_files[name])
        self.pipe.fuse_lora()
        self.pipe.unload_lora_weights()
        print(f"[model] LoRA fused: {name}")

        self._current_model = name
        print(f"[model] Switched to {name}")

    def get(self):
        return self.pipe


model_manager = ModelManager()
