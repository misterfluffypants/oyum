import io
import base64
import random
import numpy as np
import torch
from PIL import Image

_NEGATIVE = (
    "blurry, low quality, watermark, text, signature, ugly, distorted, "
    "noisy, jpeg artifacts, cropped, deformed"
)


def apply_symmetry(img: Image.Image, mode: str) -> Image.Image:
    arr = np.array(img)
    h, w = arr.shape[:2]

    if mode == "grid":
        # mirror 4 quadrants from top-left
        q = arr[: h // 2, : w // 2].copy()
        arr[: h // 2, w // 2 :] = np.fliplr(q)
        arr[h // 2 :, : w // 2] = np.flipud(q)
        arr[h // 2 :, w // 2 :] = np.flipud(np.fliplr(q))

    elif mode == "bilateral":
        # flip left half to right
        left = arr[:, : w // 2].copy()
        arr[:, w // 2 :] = np.fliplr(left)

    return Image.fromarray(arr)


def _pipe_device(pipe) -> str:
    try:
        return next(pipe.unet.parameters()).device.type
    except Exception:
        return "cpu"


def generate(pipe, prompt: str, symmetry: str = "grid", image_size: int = 1024, fast_mode: bool = False) -> str:
    seed = random.randint(0, 2**32 - 1)
    generator = torch.Generator(device=_pipe_device(pipe)).manual_seed(seed)

    if symmetry == "bilateral":
        width, height = image_size, int(image_size * 1.5)
    else:
        width = height = image_size

    if image_size >= 1024:
        steps = 8
    elif image_size >= 768:
        steps = 6 if fast_mode else 8
    else:
        steps = 4 if fast_mode else 6

    if torch.cuda.is_available():
        torch.cuda.empty_cache()

    print(f"[gen] {symmetry}  {width}×{height}  steps={steps}")

    result = pipe(
        prompt=prompt,
        negative_prompt=_NEGATIVE,
        num_inference_steps=steps,
        guidance_scale=7.5,
        height=height,
        width=width,
        original_size=(height, width),
        target_size=(height, width),
        generator=generator,
    )

    image = result.images[0]
    image = apply_symmetry(image, symmetry)

    buf = io.BytesIO()
    image.save(buf, format="PNG", optimize=True)
    return base64.b64encode(buf.getvalue()).decode()
