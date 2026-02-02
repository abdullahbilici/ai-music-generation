const fs = require("fs");
const path = require("path");

const SEED_VC_URL = process.env.SEED_VC_URL || "http://localhost:5003";

async function convert(sourceAudioPath, targetAudioPath, { jobDir, diffusionSteps = 30, semiToneShift = 0, autoF0Adjust = true } = {}) {
  const sourceBuffer = fs.readFileSync(sourceAudioPath);
  const sourceName = path.basename(sourceAudioPath);
  const targetBuffer = fs.readFileSync(targetAudioPath);
  const targetName = path.basename(targetAudioPath);

  const formData = new FormData();
  formData.append("source", new Blob([sourceBuffer]), sourceName);
  formData.append("target", new Blob([targetBuffer]), targetName);
  formData.append("diffusion_steps", String(diffusionSteps));
  formData.append("semi_tone_shift", String(semiToneShift));
  formData.append("auto_f0_adjust", String(autoF0Adjust));

  const res = await fetch(`${SEED_VC_URL}/convert`, {
    method: "POST",
    body: formData,
    signal: AbortSignal.timeout(30 * 60 * 1000), // 30 min
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Seed-VC error (${res.status}): ${err}`);
  }

  const result = await res.json();

  // Move converted file to job directory
  if (jobDir && result.file_path) {
    const dest = path.join(jobDir, "converted_vocal.wav");
    fs.copyFileSync(result.file_path, dest);
    fs.unlinkSync(result.file_path);
    result.file_path = dest;
  }

  return result;
}

module.exports = { convert };
