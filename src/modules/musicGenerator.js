const fs = require("fs");
const path = require("path");
const ACE_STEP_URL = process.env.ACE_STEP_URL || "http://localhost:5002";
const SUNO_API_KEY = process.env.SUNO_API_KEY || "";
const SUNO_API_URL = "https://api.sunoapi.org/api/v1";

function representationToTags(representation) {
  const parts = [
    representation.genre.primary,
    representation.genre.sub,
    representation.genre.era,
    `${representation.tempo.bpm} bpm`,
    `${representation.key.root} ${representation.key.scale}`,
    representation.mood.primary,
    ...representation.mood.secondary,
    representation.vocal.enabled
      ? `${representation.vocal.gender} vocal`
      : "instrumental",
    representation.vocal.style,
    ...representation.instrumentation.map((i) => i.instrument),
    representation.production.overall_feel,
  ];

  return parts.filter(Boolean).join(", ");
}

function lyricsToACEStep(lyrics) {
  const lines = [];
  for (const section of lyrics.sections) {
    const label = section.section.split(" ")[0].toLowerCase();
    lines.push(`[${label}]`);
    for (const line of section.lines) {
      lines.push(line);
    }
    lines.push("");
  }
  return lines.join("\n").trim();
}

function lyricsToSuno(lyrics) {
  const lines = [];
  for (const section of lyrics.sections) {
    if (section.lines.length === 0) continue;
    const label = section.section.split(" ")[0].toLowerCase();
    lines.push(`[${label}]`);
    for (const line of section.lines) {
      lines.push(line);
    }
    lines.push("");
  }
  return lines.join("\n").trim();
}

async function pollSunoTask(taskId) {
  const maxAttempts = 120;
  const interval = 5000;

  for (let i = 0; i < maxAttempts; i++) {
    await new Promise((r) => setTimeout(r, interval));

    const resp = await fetch(
      `${SUNO_API_URL}/generate/record-info?taskId=${taskId}`,
      { headers: { Authorization: `Bearer ${SUNO_API_KEY}` } }
    );
    const data = await resp.json();
    const status = data?.data?.status;

    console.log(`[Suno] Poll ${i + 1}: ${status}`);

    if (status === "SUCCESS") {
      return data.data.response.sunoData;
    }

    if (["CREATE_TASK_FAILED", "GENERATE_AUDIO_FAILED", "CALLBACK_EXCEPTION", "SENSITIVE_WORD_ERROR"].includes(status)) {
      throw new Error(`Suno generation failed: ${status} — ${data?.data?.errorMessage || "unknown"}`);
    }
  }

  throw new Error("Suno generation timed out after 10 minutes");
}

function representationToSunoStyle(representation) {
  const parts = [
    representation.genre.primary,
    representation.genre.sub,
    representation.genre.era,
    `${representation.tempo.bpm} bpm`,
    representation.mood.primary,
    representation.vocal.enabled
      ? `${representation.vocal.gender} vocal`
      : "instrumental",
    representation.vocal.style,
    representation.production.overall_feel,
  ];
  const style = parts.filter(Boolean).join(", ");
  // Suno style field max ~200 chars
  return style.length > 200 ? style.slice(0, 197) + "..." : style;
}

async function generateWithSuno(representation, lyrics, { jobDir } = {}) {
  if (!SUNO_API_KEY) {
    throw new Error("SUNO_API_KEY is not set in environment");
  }

  const tags = representationToSunoStyle(representation);
  const lyricsText = lyrics ? lyricsToSuno(lyrics) : "";
  const hasVocal = representation.vocal.enabled;

  const payload = {
    customMode: true,
    instrumental: !hasVocal,
    model: "V4",
    title: "Generated Song",
    style: tags,
    prompt: lyricsText,
    callBackUrl: "https://httpbin.org/post",
  };

  console.log("[Suno] Sending generation request...");
  console.log("[Suno] Tags:", tags);

  const resp = await fetch(`${SUNO_API_URL}/generate`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${SUNO_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = await resp.json();

  if (data.code !== 200) {
    throw new Error(`Suno API error: ${data.msg}`);
  }

  const taskId = data.data.taskId;
  console.log(`[Suno] Task created: ${taskId}`);

  const songs = await pollSunoTask(taskId);

  // Download first song
  const song = songs[0];
  const audioUrl = song.audioUrl;

  console.log(`[Suno] Downloading: ${song.title} (${song.duration}s)`);

  const audioResp = await fetch(audioUrl);
  const buffer = Buffer.from(await audioResp.arrayBuffer());

  let filePath = "music_suno.mp3";
  if (jobDir) {
    filePath = path.join(jobDir, "music_suno.mp3");
  }
  fs.writeFileSync(filePath, buffer);

  return {
    provider: "suno",
    file_path: filePath,
    tags,
    lyrics: lyricsText,
    duration: song.duration,
    suno_task_id: taskId,
    suno_songs: songs.map((s) => ({
      id: s.id,
      title: s.title,
      duration: s.duration,
      audioUrl: s.audioUrl,
    })),
  };
}

async function generateWithACEStep(representation, lyrics, { duration, seed = 42, jobDir } = {}) {
  const tags = representationToTags(representation);
  const lyricsText = lyrics ? lyricsToACEStep(lyrics) : "";

  const res = await fetch(`${ACE_STEP_URL}/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      tags,
      lyrics: lyricsText,
      duration: duration ?? representation.duration_seconds ?? 60,
      seed,
    }),
    signal: AbortSignal.timeout(30 * 60 * 1000),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`ACE-Step error (${res.status}): ${err}`);
  }

  const result = await res.json();

  if (jobDir && result.file_path) {
    const dest = path.join(jobDir, "music.wav");
    fs.copyFileSync(result.file_path, dest);
    fs.unlinkSync(result.file_path);
    result.file_path = dest;
  }

  return { provider: "ace-step", ...result };
}

async function generate(representation, lyrics, { duration, seed, jobDir, provider = "suno" } = {}) {
  if (provider === "ace-step") {
    return generateWithACEStep(representation, lyrics, { duration, seed, jobDir });
  }
  return generateWithSuno(representation, lyrics, { jobDir });
}

module.exports = { generate, representationToTags, lyricsToACEStep, lyricsToSuno };
