import os
import uuid
from fastapi import FastAPI
from pydantic import BaseModel
from acestep.pipeline_ace_step import ACEStepPipeline

app = FastAPI()
pipeline = None

OUTPUT_DIR = os.path.join(os.path.dirname(__file__), "..", "output")
os.makedirs(OUTPUT_DIR, exist_ok=True)


class GenerateRequest(BaseModel):
    tags: str
    lyrics: str
    duration: float = 60.0
    seed: int = 42


@app.on_event("startup")
def load_model():
    global pipeline
    print("Loading ACE-Step model...")
    checkpoint_dir = os.path.expanduser("~/.cache/ace-step/local")
    pipeline = ACEStepPipeline(
        checkpoint_dir=checkpoint_dir,
        dtype="float32",
        torch_compile=False,
        cpu_offload=True,
        overlapped_decode=True,
    )
    # Trigger checkpoint load
    pipeline.load_checkpoint(checkpoint_dir=checkpoint_dir)
    print("Model loaded.")


@app.post("/generate")
def generate(req: GenerateRequest):
    job_id = uuid.uuid4().hex[:8]
    save_path = os.path.join(OUTPUT_DIR, job_id)
    os.makedirs(save_path, exist_ok=True)

    pipeline(
        audio_duration=req.duration,
        prompt=req.tags,
        lyrics=req.lyrics,
        infer_step=27,
        guidance_scale=15.0,
        scheduler_type="euler",
        cfg_type="apg",
        manual_seeds=[req.seed],
        save_path=save_path,
        format="wav",
        batch_size=1,
    )

    # Find the generated wav file
    wav_files = [f for f in os.listdir(save_path) if f.endswith(".wav")]
    if not wav_files:
        return {"error": "No audio generated"}

    file_path = os.path.join(save_path, wav_files[0])
    return {"job_id": job_id, "file_path": file_path}
