import 'dotenv/config';

// Node 18+ has global fetch. If you're on Node 16, `npm i node-fetch` and import it.
const key = process.env.GEMINI_API_KEY;
if (!key) {
  console.error('GEMINI_API_KEY missing in .env');
  process.exit(1);
}

const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`;

const r = await fetch(url);
if (!r.ok) {
  console.error('List models failed:', r.status, await r.text());
  process.exit(1);
}

type Model = {
  name: string; // e.g., "models/gemini-2.0-flash"
  displayName?: string;
  supportedGenerationMethods?: string[]; // e.g., ["generateContent"]
  inputTokenLimit?: number;
  outputTokenLimit?: number;
};

const data = (await r.json()) as { models?: Model[] };
for (const m of data.models ?? []) {
  const shortName = m.name.startsWith('models/') ? m.name.slice(7) : m.name;
  const supportsGen = m.supportedGenerationMethods?.includes('generateContent') ?? false;
  console.log(
    `${shortName.padEnd(24)} | supports generateContent: ${supportsGen} | outMax: ${m.outputTokenLimit ?? '-'}`
  );
}
