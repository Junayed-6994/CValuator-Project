// src/findCandidates.ts
import type { GenerativeModel, Schema } from '@google/generative-ai';
import { SchemaType } from '@google/generative-ai';
import { pool } from './db.js';
import { extractAndParseJson } from './utils/json.js';

/** Pull the job as JSON (same shape you serve on GET /api/job/:jobId) */
async function getJobJson(jobId: number) {
  const client = await pool.connect();
  try {
    const job = (await client.query('SELECT * FROM job WHERE job_id=$1', [jobId])).rows[0];
    if (!job) return null;

    const responsibilities = (await client.query(
      'SELECT body FROM job_responsibility WHERE job_id=$1 ORDER BY display_order', [jobId]
    )).rows.map(r => r.body);

    const reqs = (await client.query(
      'SELECT kind, body FROM job_requirement WHERE job_id=$1 ORDER BY display_order', [jobId]
    )).rows;

    const benefits = (await client.query(
      'SELECT body FROM job_benefit WHERE job_id=$1 ORDER BY display_order', [jobId]
    )).rows.map(r => r.body);

    return {
      ...job,
      responsibilities,
      must_have_requirements: reqs.filter(r => r.kind === 'must_have').map(r => r.body),
      nice_to_have_requirements: reqs.filter(r => r.kind === 'nice_to_have').map(r => r.body),
      min_qualifications: reqs.filter(r => r.kind === 'min_qualification').map(r => r.body),
      preferred_qualifications: reqs.filter(r => r.kind === 'preferred_qualification').map(r => r.body),
      benefits
    };
  } finally {
    client.release();
  }
}

/** Build light JSON profiles for ALL contacts (skills + headline experience) */
async function getAllCandidateProfiles() {
  const client = await pool.connect();
  try {
    const contacts = (await client.query(`
      SELECT contact_id, name, email, phone, location
      FROM contact
      ORDER BY contact_id
    `)).rows;

    // skill categories
    const skills = (await client.query(`
      SELECT s.contact_id, sc.name AS category, s.skill_name
      FROM skill s
      JOIN skill_category sc ON sc.category_id = s.category_id
      ORDER BY s.contact_id, sc.name, s.display_order, s.skill_name
    `)).rows;

    // experiences (flatten bullets for brevity)
    const exps = (await client.query(`
      SELECT e.experience_id, e.contact_id, e.company_name, e.title, e.location,
             to_char(e.start_date, 'YYYY-MM') AS start_date,
             COALESCE(to_char(e.end_date, 'YYYY-MM'), NULL) AS end_date,
             e.is_current
      FROM experience e
      ORDER BY e.contact_id, e.display_order, e.experience_id
    `)).rows;

    const bullets = (await client.query(`
      SELECT eb.experience_id, eb.bullet_text
      FROM experience_bullet eb
      ORDER BY eb.experience_id, eb.display_order
    `)).rows;

    // index bullets by exp id
    const bulletsByExp = new Map<number, string[]>();
    for (const b of bullets) {
      if (!bulletsByExp.has(b.experience_id)) bulletsByExp.set(b.experience_id, []);
      bulletsByExp.get(b.experience_id)!.push(b.bullet_text);
    }

    // group helpers
    const skillsByContact: Record<number, Record<string, string[]>> = {};
    for (const s of skills) {
      const cid = s.contact_id as number;
      if (!skillsByContact[cid]) skillsByContact[cid] = {};
      if (!skillsByContact[cid][s.category]) skillsByContact[cid][s.category] = [];
      skillsByContact[cid][s.category].push(s.skill_name);
    }

    const expByContact: Record<number, any[]> = {};
    for (const e of exps) {
      const cid = e.contact_id as number;
      if (!expByContact[cid]) expByContact[cid] = [];
      expByContact[cid].push({
        company: e.company_name,
        title: e.title,
        start_date: e.start_date,
        end_date: e.end_date,
        location: e.location,
        is_current: e.is_current,
        bullets: bulletsByExp.get(e.experience_id) ?? []
      });
    }

    // final profiles (minimized to avoid token bloat)
    return contacts.map(c => ({
      contact_id: c.contact_id,
      contact: {
        name: c.name,
        email: c.email,
        phone: c.phone,
        location: c.location
      },
      skills: skillsByContact[c.contact_id] ?? {},
      experience: expByContact[c.contact_id] ?? []
    }));
  } finally {
    client.release();
  }
}

/** LLM output schema */
const matchSchema: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    strong_matches: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          contact_id: { type: SchemaType.NUMBER },
          score: { type: SchemaType.NUMBER },
          reasons: { type: SchemaType.STRING }
        },
        required: ['contact_id', 'score']
      }
    },
    partial_matches: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          contact_id: { type: SchemaType.NUMBER },
          score: { type: SchemaType.NUMBER },
          missing_skills: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
          improvement_notes: { type: SchemaType.STRING }
        },
        required: ['contact_id', 'score', 'missing_skills']
      }
    }
  },
  required: ['strong_matches', 'partial_matches']
};

/**
 * Run LLM classification. To stay within token limits, chunk candidates.
 * Returns aggregated { strong_matches, partial_matches } arrays.
 */
export async function findCandidatesForJob(jobId: number, model: GenerativeModel) {
  const job = await getJobJson(jobId);
  if (!job) throw new Error('Job not found');

  const allCandidates = await getAllCandidateProfiles();

  const CHUNK = 20; // tune for your data size
  const strongAll: any[] = [];
  const partialAll: any[] = [];

  for (let i = 0; i < allCandidates.length; i += CHUNK) {
    const batch = allCandidates.slice(i, i + CHUNK);

    const systemPrompt = `You are a technical recruiter.
Classify candidates against the job. 
Rules:
- "strong_matches": meet ALL must-have requirements AND minimum qualifications.
- "partial_matches": meet SOME must-haves but miss key items; list missing_skills precisely.
- Be conservative. No hallucinations. Use only provided JSON.
- Return ONLY JSON per the schema.`;

    const userPrompt = `
## Job JSON
${JSON.stringify(job).slice(0, 120000)}

## Candidate Batch JSON
${JSON.stringify(batch).slice(0, 120000)}

Scoring guidance:
- Start at 100 for perfect match; subtract for each missing must-have, critical qualification, or clear mismatch.
- Prefer recent, relevant experience, explicit skills, and project tech.
- Use integers for "score".`;

    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
      generationConfig: {
        temperature: 0.0,
        maxOutputTokens: 1500,
        responseMimeType: 'application/json',
        responseSchema: matchSchema
      }
    });

    const raw = result.response.text();
    const parsed = extractAndParseJson(raw);

    // Merge
    if (parsed?.strong_matches?.length) strongAll.push(...parsed.strong_matches);
    if (parsed?.partial_matches?.length) partialAll.push(...parsed.partial_matches);
  }

  // Deduplicate (keep best score per contact_id)
  const bestMap = new Map<number, { type: 'strong'|'partial', row: any }>();
  const upsert = (type: 'strong'|'partial', arr: any[]) => {
    for (const r of arr) {
      const prev = bestMap.get(r.contact_id);
      if (!prev || r.score > prev.row.score || (prev.type === 'partial' && type === 'strong')) {
        bestMap.set(r.contact_id, { type, row: r });
      }
    }
  };
  upsert('strong', strongAll);
  upsert('partial', partialAll);

  const mergedStrong: any[] = [];
  const mergedPartial: any[] = [];
  for (const { type, row } of bestMap.values()) {
    if (type === 'strong') mergedStrong.push(row);
    else mergedPartial.push(row);
  }

  // Order by score desc
  mergedStrong.sort((a, b) => b.score - a.score);
  mergedPartial.sort((a, b) => b.score - a.score);

  return { strong_matches: mergedStrong, partial_matches: mergedPartial };
}
