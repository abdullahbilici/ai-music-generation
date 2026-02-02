const path = require("path");
const { createJob } = require("../services/jobManager");
const sourceSeparator = require("../modules/sourceSeparator");
const voiceConverter = require("../modules/voiceConverter");
const { mixStems } = require("../modules/mixer");

async function run(songPath, voiceSamplePath) {
  const { jobId, jobDir } = createJob();

  // 1. Separate song into stems
  const { stems } = await sourceSeparator.separate(songPath, { jobDir });

  // 2. Convert vocal to target voice
  await voiceConverter.convert(stems.vocals, voiceSamplePath, { jobDir });

  // 3. Replace original vocals with converted vocal, mix all stems back
  const convertedVocalPath = path.join(jobDir, "converted_vocal.wav");
  const allStems = Object.entries(stems).map(([name, stemPath]) =>
    name === "vocals" ? convertedVocalPath : stemPath
  );

  const result = mixStems(allStems, { jobDir });

  return {
    jobId,
    audioPath: result.file_path,
  };
}

module.exports = { run };
