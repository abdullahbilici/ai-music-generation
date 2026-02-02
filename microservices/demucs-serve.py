import os
import uuid
import shutil
import subprocess
from fastapi import FastAPI, UploadFile, File
from fastapi.responses import JSONResponse

app = FastAPI()

OUTPUT_DIR = os.path.join(os.path.dirname(__file__), "..", "output", "stems")
UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "uploads")
os.makedirs(OUTPUT_DIR, exist_ok=True)
os.makedirs(UPLOAD_DIR, exist_ok=True)

MODEL = "htdemucs_6s"  # 6 stems: vocals, drums, bass, guitar, piano, other


@app.post("/separate")
async def separate(file: UploadFile = File(...)):
    job_id = uuid.uuid4().hex[:8]

    # Save uploaded file
    ext = os.path.splitext(file.filename)[1] or ".wav"
    input_path = os.path.join(UPLOAD_DIR, f"{job_id}{ext}")
    with open(input_path, "wb") as f:
        content = await file.read()
        f.write(content)

    # Run demucs
    job_output = os.path.join(OUTPUT_DIR, job_id)
    result = subprocess.run(
        [
            "python", "-m", "demucs",
            "--name", MODEL,
            "--out", job_output,
            input_path,
        ],
        capture_output=True,
        text=True,
    )

    if result.returncode != 0:
        return JSONResponse(
            status_code=500,
            content={"error": result.stderr},
        )

    # Find output stems
    # Demucs outputs to: {out}/{model}/{filename_without_ext}/
    filename_stem = os.path.splitext(os.path.basename(input_path))[0]
    stems_dir = os.path.join(job_output, MODEL, filename_stem)

    stems = {}
    if os.path.isdir(stems_dir):
        for f in os.listdir(stems_dir):
            if f.endswith(".wav"):
                stem_name = os.path.splitext(f)[0]
                stems[stem_name] = os.path.abspath(os.path.join(stems_dir, f))

    # Cleanup upload
    os.remove(input_path)

    return {
        "job_id": job_id,
        "model": MODEL,
        "stems": stems,
    }
