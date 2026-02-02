const { execFileSync } = require("child_process");
const path = require("path");

function mixStems(stemPaths, { jobDir } = {}) {
  const outputPath = jobDir ? path.join(jobDir, "final.wav") : "final.wav";

  const inputs = stemPaths.flatMap((p) => ["-i", p]);
  const filterParts = stemPaths.map((_, i) => `[${i}:a]`).join("");
  const filter = `${filterParts}amix=inputs=${stemPaths.length}:duration=longest:normalize=0`;

  execFileSync("ffmpeg", ["-y", ...inputs, "-filter_complex", filter, outputPath]);

  return { file_path: outputPath };
}

module.exports = { mixStems };
