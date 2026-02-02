const fs = require("fs");
const path = require("path");

const DEMUCS_URL = process.env.DEMUCS_URL || "http://localhost:5001";

async function separate(audioFilePath, { jobDir } = {}) {
  const fileBuffer = fs.readFileSync(audioFilePath);
  const fileName = path.basename(audioFilePath);

  const formData = new FormData();
  formData.append("file", new Blob([fileBuffer]), fileName);

  const res = await fetch(`${DEMUCS_URL}/separate`, {
    method: "POST",
    body: formData,
    signal: AbortSignal.timeout(30 * 60 * 1000), // 30 min
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Demucs error (${res.status}): ${err}`);
  }

  const result = await res.json();

  // Move stems to job directory
  if (jobDir && result.stems) {
    const stemsDir = path.join(jobDir, "stems");
    fs.mkdirSync(stemsDir, { recursive: true });
    for (const [name, srcPath] of Object.entries(result.stems)) {
      const dest = path.join(stemsDir, `${name}.wav`);
      fs.copyFileSync(srcPath, dest);
      fs.unlinkSync(srcPath);
      result.stems[name] = dest;
    }
  }

  return result;
}

module.exports = { separate };
