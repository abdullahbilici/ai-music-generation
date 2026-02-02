const GROQ_BASE_URL = "https://api.groq.com/openai/v1/chat/completions";

const MODELS = {
  PROMPT_ANALYZER: "openai/gpt-oss-20b",
  LYRICS_GENERATOR: "openai/gpt-oss-120b",
};

async function chatCompletion({ model, messages, jsonSchema = null, temperature = 0.7 }) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) throw new Error("GROQ_API_KEY is not set");

  const body = {
    model,
    messages,
    temperature,
  };

  if (jsonSchema) {
    body.response_format = {
      type: "json_schema",
      json_schema: {
        name: "response",
        strict: true,
        schema: jsonSchema,
      },
    };
  }

  const res = await fetch(GROQ_BASE_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Groq API error (${res.status}): ${err}`);
  }

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content;

  return {
    content,
    usage: data.usage,
    model: data.model,
  };
}

module.exports = { chatCompletion, MODELS };
