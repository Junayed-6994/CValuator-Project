// utils/json.ts
import { jsonrepair } from 'jsonrepair';

export function extractAndParseJson(raw: string) {
  // 1) trim & drop ```json fences if present
  let t = raw.trim().replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/,'');

  // 2) grab the biggest { ... } block
  const match = t.match(/{[\s\S]*}/);
  if (!match) throw new Error('No JSON object found in model response.');
  t = match[0];

  // 3) try strict parse, then repair
  try { return JSON.parse(t); } catch {}
  try { return jsonrepair(t); } catch (e:any) {
    throw new Error(`JSON repair failed: ${e.message}`);
  }
}
