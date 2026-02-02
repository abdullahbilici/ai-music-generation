const fs = require("fs");
const path = require("path");
const { chatCompletion, MODELS } = require("../services/llm");

const LYRICS_SCHEMA = {
  type: "object",
  properties: {
    sections: {
      type: "array",
      items: {
        type: "object",
        properties: {
          section: { type: "string" },
          lines: { type: "array", items: { type: "string" } },
        },
        required: ["section", "lines"],
        additionalProperties: false,
      },
    },
  },
  required: ["sections"],
  additionalProperties: false,
};

const SYSTEM_PROMPT = `You are a professional songwriter. You receive a structured music representation (JSON) describing a song's genre, mood, tempo, key, structure, vocal style, and more. Your job is to write lyrics that perfectly match this representation.

RULES:
- Write lyrics section by section, following the exact structure provided (intro, verse, pre-chorus, chorus, bridge, outro).
- Match the mood, energy, and theme implied by the genre and references.
- If the genre/references suggest a specific language or culture, write in that language. Default to English unless context suggests otherwise.
- Intro and outro may be instrumental — use an empty lines array for those.
- Keep syllable counts natural for the given tempo/BPM.
- Use rhyme schemes appropriate for the genre (e.g. ABAB for pop, free verse for alternative).
- Chorus lyrics should be catchy, memorable, and repeatable.
- Number duplicate sections (e.g. "Verse 1", "Verse 2", "Chorus 1", "Chorus 2").

OUTPUT FORMAT:
{
  "sections": [
    { "section": "Intro", "lines": [] },
    { "section": "Verse 1", "lines": ["line 1", "line 2", "line 3", "line 4"] },
    ...
  ]
}

Respond ONLY with valid JSON matching this schema.`;

async function generate(representation, { jobDir } = {}) {
  const userMessage = `Here is the music representation. Write lyrics for this song:\n\n${JSON.stringify(representation, null, 2)}`;

  const result = await chatCompletion({
    model: MODELS.LYRICS_GENERATOR,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: userMessage },
    ],
    jsonSchema: LYRICS_SCHEMA,
    temperature: 0.8,
  });

  const lyrics = JSON.parse(result.content);

  if (jobDir) {
    fs.writeFileSync(
      path.join(jobDir, "lyrics_generator.json"),
      JSON.stringify({ lyrics, usage: result.usage, model: result.model }, null, 2),
    );
  }

  return {
    lyrics,
    usage: result.usage,
    model: result.model,
  };
}

module.exports = { generate };
