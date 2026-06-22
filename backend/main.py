import os
import glob as _glob
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from model import model_manager
from schemas import GenerateRequest, GenerateResponse, ContactRequest
from generator import generate
from payment_router import router as payment_router

_MODELS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models")


@asynccontextmanager
async def lifespan(app: FastAPI):
    model_manager.load()
    yield


app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000",
        "http://localhost:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(payment_router)


@app.get("/api/models")
def list_models():
    if not os.path.isdir(_MODELS_DIR):
        return {"models": []}
    files = _glob.glob(os.path.join(_MODELS_DIR, "*.safetensors"))
    names = [os.path.splitext(os.path.basename(f))[0] for f in sorted(files)]
    return {"models": names}


@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "model_loaded": model_manager.pipe is not None,
        "image_size": model_manager.image_size,
    }


@app.post("/api/generate", response_model=GenerateResponse)
def generate_endpoint(req: GenerateRequest):
    if model_manager.pipe is None:
        raise HTTPException(
            status_code=503,
            detail="Model is still loading. Please try again in a moment.",
        )

    if not model_manager.use_cuda:
        raise HTTPException(
            status_code=503,
            detail=(
                "CUDA GPU not available — generating on CPU would freeze your PC. "
                "Reinstall PyTorch with CUDA support: "
                "pip install torch torchvision --index-url https://download.pytorch.org/whl/cu121"
            ),
        )

    prompt = f"{req.prompt}, ornamental pattern, high contrast, detailed"

    try:
        model_manager.set_model(req.model)
        img = generate(
            model_manager.pipe,
            prompt,
            req.symmetry,
            model_manager.image_size,
            model_manager.fast_mode,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

    return GenerateResponse(status="success", image_url=f"data:image/png;base64,{img}")


@app.post("/api/contact")
def contact(req: ContactRequest):
    # no smtp, just return ok
    return {"status": "ok"}
