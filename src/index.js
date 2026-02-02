require("dotenv").config();
const express = require("express");
const promptAnalyzer = require("./modules/promptAnalyzer");
const lyricsGenerator = require("./modules/lyricsGenerator");
const musicGenerator = require("./modules/musicGenerator");
const sourceSeparator = require("./modules/sourceSeparator");
const voiceConverter = require("./modules/voiceConverter");
const musicGeneration = require("./flows/musicGeneration");
const vocalCover = require("./flows/vocalCover");
const { createJob } = require("./services/jobManager");
const multer = require("multer");
const path = require("path");

const upload = multer({ dest: path.join(__dirname, "..", "uploads") });

const app = express();
app.use(express.json());

// --- Test Endpoints ---

app.post("/test/prompt-analyzer", async (req, res) => {
  try {
    const { prompt } = req.body;
    if (!prompt) return res.status(400).json({ error: "prompt is required" });

    const { jobId, jobDir } = createJob();
    const result = await promptAnalyzer.analyze(prompt, { jobDir });
    res.json({ jobId, ...result });
  } catch (err) {
    console.error("Prompt Analyzer error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

app.post("/test/lyrics-generator", async (req, res) => {
  try {
    const { representation } = req.body;
    if (!representation) return res.status(400).json({ error: "representation is required" });

    const { jobId, jobDir } = createJob();
    const result = await lyricsGenerator.generate(representation, { jobDir });
    res.json({ jobId, ...result });
  } catch (err) {
    console.error("Lyrics Generator error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

app.post("/test/music-generator", async (req, res) => {
  try {
    const { representation, lyrics, duration, seed, provider } = req.body;
    if (!representation || !lyrics)
      return res.status(400).json({ error: "representation and lyrics are required" });

    const { jobId, jobDir } = createJob();
    const result = await musicGenerator.generate(representation, lyrics, { duration, seed, jobDir, provider });
    res.json({ jobId, ...result });
  } catch (err) {
    console.error("Music Generator error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

app.post("/test/source-separator", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "audio file is required" });

    const { jobId, jobDir } = createJob();
    const result = await sourceSeparator.separate(req.file.path, { jobDir });
    res.json({ jobId, ...result });
  } catch (err) {
    console.error("Source Separator error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

app.post("/test/voice-converter", upload.fields([{ name: "source" }, { name: "target" }]), async (req, res) => {
  try {
    if (!req.files?.source?.[0] || !req.files?.target?.[0])
      return res.status(400).json({ error: "source and target audio files are required" });

    const { jobId, jobDir } = createJob();
    const result = await voiceConverter.convert(req.files.source[0].path, req.files.target[0].path, { jobDir });
    res.json({ jobId, ...result });
  } catch (err) {
    console.error("Voice Converter error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

// --- Flow Endpoints ---

app.post("/flows/music-generation", async (req, res) => {
  try {
    const { prompt, duration, seed } = req.body;
    if (!prompt) return res.status(400).json({ error: "prompt is required" });

    const result = await musicGeneration.run(prompt, { duration, seed });
    res.json(result);
  } catch (err) {
    console.error("Music Generation flow error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

app.post("/flows/vocal-cover", upload.fields([{ name: "song" }, { name: "voice" }]), async (req, res) => {
  try {
    if (!req.files?.song?.[0] || !req.files?.voice?.[0])
      return res.status(400).json({ error: "song and voice audio files are required" });

    const result = await vocalCover.run(req.files.song[0].path, req.files.voice[0].path);
    res.json(result);
  } catch (err) {
    console.error("Vocal Cover flow error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
