const { createJob } = require("../services/jobManager");
const promptAnalyzer = require("../modules/promptAnalyzer");
const lyricsGenerator = require("../modules/lyricsGenerator");
const musicGenerator = require("../modules/musicGenerator");

async function run(prompt, { duration, seed } = {}) {
  const { jobId, jobDir } = createJob();

  // 1. Prompt → structured representation
  const { representation } = await promptAnalyzer.analyze(prompt, { jobDir });

  // 2. Representation → lyrics (skip if instrumental)
  let lyrics = null;
  if (representation.vocal.enabled) {
    const lyricsResult = await lyricsGenerator.generate(representation, { jobDir });
    lyrics = lyricsResult.lyrics;
  }

  // 3. Representation + lyrics → audio
  const result = await musicGenerator.generate(representation, lyrics, {
    duration,
    seed,
    jobDir,
  });

  return {
    jobId,
    audioPath: result.file_path,
  };
}

module.exports = { run };
