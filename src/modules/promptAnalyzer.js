const fs = require("fs");
const path = require("path");
const { chatCompletion, MODELS } = require("../services/llm");

const REPRESENTATION_SCHEMA = {
  type: "object",
  properties: {
    genre: {
      type: "object",
      properties: {
        primary: { type: "string" },
        sub: { type: "string" },
        era: { type: "string" },
        references: { type: "array", items: { type: "string" } },
      },
      required: ["primary", "sub", "era", "references"],
      additionalProperties: false,
    },
    mood: {
      type: "object",
      properties: {
        primary: { type: "string" },
        secondary: { type: "array", items: { type: "string" } },
        energy_level: { type: "number" },
      },
      required: ["primary", "secondary", "energy_level"],
      additionalProperties: false,
    },
    tempo: {
      type: "object",
      properties: {
        bpm: { type: "integer" },
        feel: { type: "string" },
      },
      required: ["bpm", "feel"],
      additionalProperties: false,
    },
    key: {
      type: "object",
      properties: {
        root: { type: "string" },
        scale: { type: "string" },
        chord_progression: { type: "array", items: { type: "string" } },
      },
      required: ["root", "scale", "chord_progression"],
      additionalProperties: false,
    },
    structure: {
      type: "array",
      items: {
        type: "object",
        properties: {
          section: { type: "string" },
          bars: { type: "integer" },
        },
        required: ["section", "bars"],
        additionalProperties: false,
      },
    },
    instrumentation: {
      type: "array",
      items: {
        type: "object",
        properties: {
          instrument: { type: "string" },
          role: { type: "string" },
          style: { type: "string" },
        },
        required: ["instrument", "role", "style"],
        additionalProperties: false,
      },
    },
    vocal: {
      type: "object",
      properties: {
        enabled: { type: "boolean" },
        gender: { type: "string" },
        style: { type: "string" },
        range: { type: "string" },
        techniques: { type: "array", items: { type: "string" } },
        harmonies: { type: "boolean" },
      },
      required: ["enabled", "gender", "style", "range", "techniques", "harmonies"],
      additionalProperties: false,
    },
    production: {
      type: "object",
      properties: {
        mix_style: { type: "string" },
        reverb: { type: "string" },
        overall_feel: { type: "string" },
      },
      required: ["mix_style", "reverb", "overall_feel"],
      additionalProperties: false,
    },
    duration_seconds: { type: "integer" },
  },
  required: [
    "genre", "mood", "tempo", "key", "structure",
    "instrumentation", "vocal", "production", "duration_seconds",
  ],
  additionalProperties: false,
};

const SYSTEM_PROMPT = `You are a music production expert and analyst. Your job is to take a user's free-form text prompt describing a song they want and convert it into a detailed, structured music representation as JSON.

RULES:
- Fill ALL fields even if the user didn't specify them. Use your music domain knowledge to infer sensible defaults.
- genre.references: pick 2-3 well-known artists that match the described style.
- mood.energy_level: a float between 0.0 (very calm) and 1.0 (very intense).
- tempo.bpm: pick a realistic BPM for the genre. feel: a short descriptor (e.g. "driving", "laid-back groove").
- key: choose a key and chord progression (roman numerals) typical for the genre.
- structure: provide a full song structure with section names (intro, verse, pre-chorus, chorus, bridge, outro) and bar counts. A typical song has 8-12 sections.
- instrumentation: list 3-6 instruments with role (lead, rhythm, foundation, texture, etc.) and style description.
- vocal: if the user wants vocals, fill all vocal fields. If instrumental, set enabled=false and fill remaining fields with empty/default values.
- production: describe mix style, reverb approach, and overall feel.
- duration_seconds: estimate total duration based on tempo and bar counts.

OUTPUT FORMAT:
{
  "genre": { "primary": "", "sub": "", "era": "", "references": [] },
  "mood": { "primary": "", "secondary": [], "energy_level": 0.0 },
  "tempo": { "bpm": 0, "feel": "" },
  "key": { "root": "", "scale": "", "chord_progression": [] },
  "structure": [{ "section": "", "bars": 0 }],
  "instrumentation": [{ "instrument": "", "role": "", "style": "" }],
  "vocal": { "enabled": true, "gender": "", "style": "", "range": "", "techniques": [], "harmonies": false },
  "production": { "mix_style": "", "reverb": "", "overall_feel": "" },
  "duration_seconds": 0
}

Respond ONLY with valid JSON matching this exact schema. No markdown, no explanation.`;

async function analyze(prompt, { jobDir } = {}) {
  const result = await chatCompletion({
    model: MODELS.PROMPT_ANALYZER,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: prompt },
    ],
    jsonSchema: REPRESENTATION_SCHEMA,
    temperature: 0.7,
  });

  const representation = JSON.parse(result.content);

  if (jobDir) {
    fs.writeFileSync(
      path.join(jobDir, "prompt_analyzer.json"),
      JSON.stringify({ representation, usage: result.usage, model: result.model }, null, 2),
    );
  }

  return {
    representation,
    usage: result.usage,
    model: result.model,
  };
}

module.exports = { analyze, REPRESENTATION_SCHEMA };
