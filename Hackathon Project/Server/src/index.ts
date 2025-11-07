import "dotenv/config";
import express from "express";
import cors from "cors";
import multer from "multer";
import {
  GoogleGenerativeAI,
  SchemaType,
  type Schema,
} from "@google/generative-ai";
import { z } from "zod";
import { extractAndParseJson } from "./utils/json.js";
import { saveResumeToDb } from "./saveResume.js";
import { getCandidateProfile } from "./getCandidate.js";
import { saveJobToDb } from "./saveJob.js";
import { getAllJobs } from "./getAllJobs.js";
import {getAllApplicants} from "./getAllApplicatns.js";
import type { PoolClient } from "pg";

function toks(s: string) {
  return (s || "")
    .toLowerCase()
    .split(/[^a-z0-9\+\#\.]+/g) // keep C++, C#, Node.js-ish tokens
    .filter(Boolean);
}

function uniq<T>(arr: T[]) {
  return Array.from(new Set(arr));
}

async function getJobJSON(client: PoolClient, jobId: number) {
  const job = (await client.query("SELECT * FROM job WHERE job_id=$1", [jobId]))
    .rows[0];
  if (!job) return null;

  const responsibilities = (
    await client.query(
      "SELECT body FROM job_responsibility WHERE job_id=$1 ORDER BY display_order",
      [jobId]
    )
  ).rows.map((r) => r.body);
  const reqs = (
    await client.query(
      "SELECT kind, body FROM job_requirement WHERE job_id=$1 ORDER BY display_order",
      [jobId]
    )
  ).rows;

  const benefits = (
    await client.query(
      "SELECT body FROM job_benefit WHERE job_id=$1 ORDER BY display_order",
      [jobId]
    )
  ).rows.map((r) => r.body);

  return {
    ...job,
    responsibilities,
    must_have_requirements: reqs
      .filter((r) => r.kind === "must_have")
      .map((r) => r.body),
    nice_to_have_requirements: reqs
      .filter((r) => r.kind === "nice_to_have")
      .map((r) => r.body),
    min_qualifications: reqs
      .filter((r) => r.kind === "min_qualification")
      .map((r) => r.body),
    preferred_qualifications: reqs
      .filter((r) => r.kind === "preferred_qualification")
      .map((r) => r.body),
    benefits,
  };
}

const app = express();
app.use(cors());
app.use(express.json());

const upload = multer({ limits: { fileSize: 25 * 1024 * 1024 } });

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
// Flash = faster/cheaper; Pro = stronger. Both support structured outputs.
const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

// --- Strongly typed schema (use SchemaType enums) ---
const responseSchema: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    contact: {
      type: SchemaType.OBJECT,
      properties: {
        name: { type: SchemaType.STRING },
        email: { type: SchemaType.STRING },
        phone: { type: SchemaType.STRING },
        location: { type: SchemaType.STRING },
        links: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
      },
    },
    experience: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          company: { type: SchemaType.STRING },
          title: { type: SchemaType.STRING },
          start_date: { type: SchemaType.STRING },
          end_date: { type: SchemaType.STRING },
          location: { type: SchemaType.STRING },
          bullets: {
            type: SchemaType.ARRAY,
            items: { type: SchemaType.STRING },
          },
        },
        required: ["company", "title"],
      },
    },
    education: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          degree: { type: SchemaType.STRING },
          institute: { type: SchemaType.STRING },
          year: { type: SchemaType.STRING },
        },
      },
    },
    skills: {
      type: SchemaType.OBJECT,
      properties: {
        primary: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
        secondary: {
          type: SchemaType.ARRAY,
          items: { type: SchemaType.STRING },
        },
      },
    },
    projects: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          name: { type: SchemaType.STRING },
          tech: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
          summary: { type: SchemaType.STRING },
        },
      },
    },
  },
  required: ["experience", "skills", "education"],
};

// Optional runtime validation
const ResumeZ = z.object({
  contact: z
    .object({
      name: z.string().optional(),
      email: z.string().optional(),
      phone: z.string().optional(),
      location: z.string().optional(),
      links: z.array(z.string()).optional(),
    })
    .optional(),
  experience: z.array(
    z.object({
      company: z.string(),
      title: z.string(),
      start_date: z.string().optional(),
      end_date: z.string().optional(),
      location: z.string().optional(),
      bullets: z.array(z.string()).optional(),
    })
  ),
  education: z.array(
    z.object({
      degree: z.string().optional(),
      institute: z.string().optional(),
      year: z.string().optional(),
    })
  ),
  skills: z.object({
    primary: z.array(z.string()).optional(),
    secondary: z.array(z.string()).optional(),
  }),
  projects: z
    .array(
      z.object({
        name: z.string().optional(),
        tech: z.array(z.string()).optional(),
        summary: z.string().optional(),
      })
    )
    .optional(),
});

// --- Job Circular schema ---
const jobCircularSchema: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    title: { type: SchemaType.STRING }, // e.g., "Backend Engineer (Node.js)"
    department: { type: SchemaType.STRING }, // optional
    employment_type: { type: SchemaType.STRING }, // Full-time / Contract / Intern
    location: { type: SchemaType.STRING }, // Remote / Dhaka / Hybrid, etc.
    summary: { type: SchemaType.STRING }, // 3–5 line overview
    responsibilities: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
    },
    must_have_requirements: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
    },
    nice_to_have_requirements: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
    },
    min_qualifications: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
    },
    preferred_qualifications: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
    },
    compensation: { type: SchemaType.STRING }, // optional/free-text
    benefits: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    application_instructions: { type: SchemaType.STRING },
    equal_opportunity_statement: { type: SchemaType.STRING },
  },
  required: [
    "title",
    "summary",
    "responsibilities",
    "must_have_requirements",
    "min_qualifications",
    "application_instructions",
  ],
};

// --- Resume vs Job compare schema ---
const compareSchema: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    percentage: { type: SchemaType.NUMBER },
    matched_skills: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
    },
    missing_skills: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
    },
    recommended_skills: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
    },
    explanation: { type: SchemaType.STRING },
  },
  required: ["percentage", "matched_skills", "missing_skills"],
};

// --- Candidate matching output schema for the model ---
const matchOutputSchema: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    strong_matches: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          contact_id: { type: SchemaType.NUMBER },
          score: { type: SchemaType.NUMBER }, // 0–100
          reasons: { type: SchemaType.STRING },
        },
        required: ["contact_id", "score"],
      },
    },
    partial_matches: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          contact_id: { type: SchemaType.NUMBER },
          score: { type: SchemaType.NUMBER }, // 0–100
          reasons: { type: SchemaType.STRING },
          missing_skills: {
            type: SchemaType.ARRAY,
            items: { type: SchemaType.STRING },
          },
        },
        required: ["contact_id", "score"],
      },
    },
  },
  required: ["strong_matches", "partial_matches"],
};

app.post("/api/parse", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });
    if (req.file.mimetype !== "application/pdf") {
      return res.status(400).json({ error: "Only PDF allowed" });
    }

    const b64 = req.file.buffer.toString("base64");

    const prompt = `You are an information extraction engine for resumes/CVs.
Rules:
- Use only content from the PDF; do not hallucinate.
- Keep impact metrics if present.
- Normalize dates as "YYYY-MM".
- Skills: dedupe; split into primary vs secondary.
Return JSON only; no commentary.`;

    const result = await model.generateContent({
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            { inlineData: { data: b64, mimeType: "application/pdf" } },
          ],
        },
      ],
      generationConfig: {
        // give the model enough headroom for large resumes
        maxOutputTokens: 8192,
        temperature: 0.2,
        responseMimeType: "application/json",
        responseSchema,
      },
    });

    // Inspect finish reason (helps diagnose truncation)
    const cand = result.response.candidates?.[0];
    const finish = cand?.finishReason;
    if (finish && finish !== "STOP") {
      console.warn("Non-STOP finishReason:", finish, cand?.safetyRatings);
    }

    const raw = result.response.text(); // may include junk around JSON
    // console.log('RAW OUTPUT >>>', raw); // uncomment once for debugging

    const parsed = extractAndParseJson(raw);

    const validated = ResumeZ.parse(parsed);

    // simple dedupe
    validated.skills = {
      primary: Array.from(new Set(validated.skills?.primary ?? [])),
      secondary: Array.from(new Set(validated.skills?.secondary ?? [])),
    };

    //database e dhukabo ekhon
    const { contactId } = await saveResumeToDb(validated as any);
    return res.json({ contactId, ...validated });
  } catch (e: any) {
    console.error(e);
    return res
      .status(500)
      .json({ error: e.message ?? "Gemini extraction failed" });
  }
});

app.get("/api/candidate/:contactId", async (req, res) => {
  try {
    const contactId = Number(req.params.contactId);
    if (!Number.isFinite(contactId)) {
      return res.status(400).json({ error: "Invalid contact_id" });
    }
    const profile = await getCandidateProfile(contactId);
    if (!profile) {
      return res.status(404).json({ error: "Candidate not found" });
    }
    return res.json(profile);
  } catch (e: any) {
    console.error(e);
    return res.status(500).json({ error: e?.message ?? "Server error" });
  }
});

app.use(express.json()); // ensure JSON body parsing is enabled once at top

// app.post('/api/job-circular', async (req, res) => {
//   try {
//     const { description } = req.body ?? {};
//     if (!description || typeof description !== 'string' || description.trim().length < 10) {
//       return res.status(400).json({ error: 'Provide a longer job description (>=10 chars).' });
//     }

//     const systemPrompt = `You are a job circular writer.
// Produce a formal job circular suitable for posting on company career pages and job boards.
// Write in clear, concise, professional English. Avoid hype. Use neutral, inclusive language.
// Return ONLY JSON following the provided schema.`;

//     const userPrompt = `Draft a job circular based on this description:

// ${description}

// Guidelines:
// - Title should be precise (role + level if given).
// - Responsibilities as bullet points (actionable, team-context-aware).
// - Must-have vs nice-to-have MUST be separated.
// - Qualifications: list minimum vs preferred.
// - If compensation not provided, omit or say "Competitive".
// - Application instructions: include email/URL placeholders if absent.
// - Include a concise equal-opportunity statement.`;

//     const result = await model.generateContent({
//       contents: [{
//         role: 'user',
//         parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }]
//       }],
//       generationConfig: {
//         temperature: 0.2,
//         maxOutputTokens: 2048,
//         responseMimeType: 'application/json',
//         responseSchema: jobCircularSchema
//       }
//     });

//     const raw = result.response.text();
//     const json = extractAndParseJson(raw);   // reuse your robust parser
//     return res.json(json);

//   } catch (e: any) {
//     console.error(e);
//     return res.status(500).json({ error: e?.message ?? 'Job circular generation failed' });
//   }
// });

// Compare resume (parsed JSON) with a job description: returns match percentage and missing/recommended skills
app.post("/api/compare", async (req, res) => {
  try {
    const { resume, description } = req.body ?? {};
    if (
      !description ||
      typeof description !== "string" ||
      description.trim().length < 10
    ) {
      return res
        .status(400)
        .json({ error: "Provide a longer job description (>=10 chars)." });
    }
    if (!resume || typeof resume !== "object") {
      return res
        .status(400)
        .json({ error: "Provide a parsed resume JSON (from /api/parse)." });
    }

    // --- MODIFICATION 1: Strengthened systemPrompt ---
    const systemPrompt = `You are an assistant that compares a candidate resume (structured JSON) against a job description.
**STRICT RULE: Return ONLY a single, valid JSON object that strictly adheres to the provided schema. Do not include any surrounding text, comments, or markdown fences (\`\`\`) outside of the JSON structure.**
Return a JSON object with:
- percentage: integer 0-100 representing how well the resume matches the job description.
- matched_skills: array of skill strings present in both resume and job requirements.
- missing_skills: array of skill strings present in job but missing in resume.
- recommended_skills: short list of 3 skills that would most improve the candidate's match to 100%.
- explanation: brief rationale for the percentage and recommendations.
Return ONLY JSON following the provided schema.`;

    // --- MODIFICATION 2: Improved userPrompt with clearer analysis guidelines ---
    const userPrompt = `Analyze the candidate's resume (structured JSON) against the job description provided below.

## Job Description
${description}

## Candidate Resume (JSON)
${JSON.stringify(resume, null, 2)}

## Analysis Guidelines
1.  **Percentage Calculation:** Calculate the percentage (0-100) based on the fulfillment of the job's **Must-Have Requirements** (70% weight) and the overall **Role/Experience Fit** (30% weight). Be conservative and defensible.
2.  **Source of Skills:** Use the candidate's **skills** lists, **experience bullets**, and **project tech** lists to find matches.
3.  **Missing Skills:** The **missing_skills** array should only contain specific, non-negotiable requirements mentioned in the job description that are entirely absent from the resume.
4.  **Recommended Skills:** Suggest 3 specific skills or technologies that would logically close the gap to 100%.
5.  **Explanation:** The **explanation** must briefly justify the calculated percentage by mentioning key matches and key missing requirements.`;

    const result = await model.generateContent({
      contents: [
        { role: "user", parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] },
      ],
      generationConfig: {
        // --- MODIFICATION 3: Reduced temperature for maximum structural adherence ---
        temperature: 0.0,
        maxOutputTokens: 800,
        responseMimeType: "application/json",
        responseSchema: compareSchema,
      },
    });

    const raw = result.response.text();
    // Try robust parser first (handles extra text around JSON)
    let parsed;
    try {
      parsed = extractAndParseJson(raw);
    } catch (e) {
      // fallback: try strict JSON.parse
      try {
        parsed = JSON.parse(raw);
      } catch (e2) {
        // --- MODIFICATION 4: Enhanced Error Handling ---
        console.error(
          "Compare: Model returned non-JSON response. Raw snippet:",
          raw.slice(0, 200) + (raw.length > 200 ? "..." : "")
        );
        return res.status(502).json({
          error: "Model returned malformed or non-JSON response. Please retry.",
          snippet: raw.slice(0, 500),
        });
      }
    }
    return res.json(parsed);
  } catch (e: any) {
    console.error(e);
    return res.status(500).json({ error: e?.message ?? "Compare failed" });
  }
});

app.post("/api/job-circular", async (req, res) => {
  try {
    const { description, company_id, company_name } = req.body ?? {};
    if (
      !description ||
      typeof description !== "string" ||
      description.trim().length < 10
    ) {
      return res
        .status(400)
        .json({ error: "Provide a longer job description (>=10 chars)." });
    }

    const systemPrompt = `You are a job circular writer.
Produce a formal job circular suitable for posting on company career pages and job boards.
Write in clear, concise, professional English. Avoid hype. Use neutral, inclusive language.
Return ONLY JSON following the provided schema.`;

    const userPrompt = `Draft a job circular based on this description:

${description}

Guidelines:
- Title should be precise (role + level if given).
- Responsibilities as bullet points (actionable, team-context-aware).
- Must-have vs nice-to-have MUST be separated.
- Qualifications: list minimum vs preferred.
- If compensation not provided, omit or say "Competitive".
- Application instructions: include email/URL placeholders if absent.
- Include a concise equal-opportunity statement.`;

    const result = await model.generateContent({
      contents: [
        { role: "user", parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] },
      ],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 2048,
        responseMimeType: "application/json",
        responseSchema: jobCircularSchema,
      },
    });

    const raw = result.response.text();
    const job = extractAndParseJson(raw);

    // Attach optional company info from body (if you want to store it)
    job.company_id = company_id ?? null;
    job.company_name = company_name ?? null;

    // ---- INSERT INTO DB ----
    const { jobId } = await saveJobToDb(job);

    return res.json({ jobId, ...job });
  } catch (e: any) {
    console.error(e);
    return res
      .status(500)
      .json({ error: e?.message ?? "Job circular generation failed" });
  }
});

app.get("/api/job/:jobId", async (req, res) => {
  const jobId = Number(req.params.jobId);
  if (!Number.isFinite(jobId))
    return res.status(400).json({ error: "Invalid jobId" });

  // naive hydration; optimize with joins if you like
  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();
  try {
    const job = (
      await client.query("SELECT * FROM job WHERE job_id=$1", [jobId])
    ).rows[0];
    if (!job) return res.status(404).json({ error: "Not found" });

    const responsibilities = (
      await client.query(
        "SELECT body FROM job_responsibility WHERE job_id=$1 ORDER BY display_order",
        [jobId]
      )
    ).rows.map((r) => r.body);

    const reqs = (
      await client.query(
        "SELECT kind, body FROM job_requirement WHERE job_id=$1 ORDER BY display_order",
        [jobId]
      )
    ).rows;

    const benefits = (
      await client.query(
        "SELECT body FROM job_benefit WHERE job_id=$1 ORDER BY display_order",
        [jobId]
      )
    ).rows.map((r) => r.body);

    // regroup requirements by kind
    const jobJson: any = {
      ...job,
      responsibilities,
      must_have_requirements: reqs
        .filter((r) => r.kind === "must_have")
        .map((r) => r.body),
      nice_to_have_requirements: reqs
        .filter((r) => r.kind === "nice_to_have")
        .map((r) => r.body),
      min_qualifications: reqs
        .filter((r) => r.kind === "min_qualification")
        .map((r) => r.body),
      preferred_qualifications: reqs
        .filter((r) => r.kind === "preferred_qualification")
        .map((r) => r.body),
      benefits,
    };

    return res.json(jobJson);
  } catch (e: any) {
    console.error(e);
    return res.status(500).json({ error: e?.message ?? "Server error" });
  } finally {
    client.release();
  }
});

app.get('/api/job/:jobId/matches', async (req, res) => {
  const jobId = Number(req.params.jobId);
  if (!Number.isFinite(jobId)) {
    return res.status(400).json({ error: 'Invalid jobId' });
  }

  const { Pool } = await import('pg');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();

  try {
    // 1️⃣ Load job data
    const job = (await client.query('SELECT * FROM job WHERE job_id=$1', [jobId])).rows[0];
    if (!job) return res.status(404).json({ error: 'Job not found' });

    const requirements = (await client.query(
      'SELECT kind, body FROM job_requirement WHERE job_id=$1', [jobId]
    )).rows;
    const jobDesc = `
${job.title} — ${job.summary || ''}
Requirements:
${requirements.map((r: any) => `- ${r.kind}: ${r.body}`).join('\n')}
`;

    // 2️⃣ Load all candidates
    const candidates = (await client.query(`
      SELECT contact_id, name, email, phone, location
      FROM contact
      ORDER BY contact_id
    `)).rows;

    const resumes = [];
    for (const c of candidates) {
      const exp = (await client.query(
        'SELECT title, company_name, location FROM experience WHERE contact_id=$1', [c.contact_id]
      )).rows;
      const skills = (await client.query(
        'SELECT skill_name FROM skill WHERE contact_id=$1', [c.contact_id]
      )).rows.map((s: any) => s.skill_name);
      resumes.push({ contact_id: c.contact_id, contact: c, experience: exp, skills });
    }

    // 3️⃣ Ask LLM to analyze all resumes
    const genAI = new (await import('@google/generative-ai')).GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

    const prompt = `
You are a hiring assistant. Compare the following resumes to the job description below.
Group them into:
1. strong_matches — candidates that fulfill almost all requirements.
2. partial_matches — candidates that meet some but not all requirements.
Return JSON:
{
  "strong_matches": [
    { "contact_id": number, "score": number, "reasons": string }
  ],
  "partial_matches": [
    { "contact_id": number, "score": number, "missing_skills": string[], "reasons": string }
  ]
}

## Job Description
${jobDesc}

## Candidates
${JSON.stringify(resumes, null, 2)}
`;

    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.2, responseMimeType: 'application/json' }
    });

    const raw = result.response.text();
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return res.status(502).json({
        error: 'Model returned malformed JSON',
        snippet: raw.slice(0, 200)
      });
    }

    res.json(parsed);
  } catch (err: any) {
    console.error(err);
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});


app.get("/api/job/:jobId/matches", async (req, res) => {
  const jobId = Number(req.params.jobId);
  if (!Number.isFinite(jobId))
    return res.status(400).json({ error: "Invalid jobId" });

  const { Pool } = await import("pg");
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();
  try {
    const job = await getJobJSON(client, jobId);
    if (!job) return res.status(404).json({ error: "Job not found" });

    // Build required/optional token sets from job fields
    const reqHard = uniq([
      ...job.must_have_requirements.flatMap(toks),
      ...job.min_qualifications.flatMap(toks),
    ]).filter((x) => x.length > 1); // drop single-letter

    const reqSoft = uniq([
      ...job.responsibilities.flatMap(toks),
      ...job.preferred_qualifications.flatMap(toks),
      ...job.nice_to_have_requirements.flatMap(toks),
    ]).filter((x) => x.length > 1);

    // Pull candidates with skills + bullets + project tech
    // (You can optimize with LEFT JOIN + array_agg; kept simple/clear here.)
    const contacts = (
      await client.query("SELECT * FROM contact ORDER BY contact_id")
    ).rows;

    const strong: any[] = [];
    const partial: any[] = [];

    for (const c of contacts) {
      // skills
      const skRows = (
        await client.query(
          `SELECT s.skill_name, sc.name AS cat
         FROM skill s JOIN skill_category sc ON s.category_id = sc.category_id
         WHERE s.contact_id=$1 ORDER BY s.display_order`,
          [c.contact_id]
        )
      ).rows;

      // experience bullets
      const expRows = (
        await client.query(
          `SELECT e.title, e.company_name, b.bullet_text
         FROM experience e
         LEFT JOIN experience_bullet b ON b.experience_id = e.experience_id
         WHERE e.contact_id=$1
         ORDER BY e.display_order, b.display_order`,
          [c.contact_id]
        )
      ).rows;

      // projects + tech
      const projRows = (
        await client.query(
          `SELECT p.project_id, p.name, p.summary, t.technology
         FROM project p
         LEFT JOIN project_technology t ON t.project_id = p.project_id
         WHERE p.contact_id=$1
         ORDER BY p.display_order`,
          [c.contact_id]
        )
      ).rows;

      // flatten candidate tokens
      const skillTokens = skRows.flatMap((r) => toks(r.skill_name));
      const bulletTokens = expRows
        .flatMap((r) => toks(r.bullet_text || ""))
        .concat(
          expRows.flatMap((r) => toks(r.title || "")),
          expRows.flatMap((r) => toks(r.company_name || ""))
        );
      const projTokens = projRows
        .flatMap((r) => toks(r.technology || ""))
        .concat(
          projRows.flatMap((r) => toks(r.summary || "")),
          projRows.flatMap((r) => toks(r.name || ""))
        );

      const candBag = new Set(
        uniq([...skillTokens, ...bulletTokens, ...projTokens])
      );

      // scoring
      const missingHard = reqHard.filter((t) => !candBag.has(t));
      const haveHard = reqHard.filter((t) => candBag.has(t));
      const haveSoft = reqSoft.filter((t) => candBag.has(t));

      const hardScore = reqHard.length ? haveHard.length / reqHard.length : 1;
      // Soft contributes up to +0.3
      const softScore = reqSoft.length
        ? Math.min(haveSoft.length / Math.max(reqSoft.length, 1), 1) * 0.3
        : 0;

      const score = Math.round((hardScore * 0.7 + softScore) * 100);

      const entry = {
        contact_id: c.contact_id,
        score,
        reasons: haveHard.length
          ? `Matches required: ${uniq(haveHard).slice(0, 8).join(", ")}${
              haveHard.length > 8 ? "…" : ""
            }`
          : undefined,
        missing_skills: uniq(missingHard).slice(0, 10),
      };

      if (missingHard.length === 0 && reqHard.length > 0) {
        strong.push(entry);
      } else if (score >= 40) {
        partial.push(entry);
      }
    }

    // sort best first
    strong.sort((a, b) => b.score - a.score);
    partial.sort((a, b) => b.score - a.score);

    return res.json({ strong_matches: strong, partial_matches: partial });
  } catch (e: any) {
    console.error("matches error:", e);
    return res.status(500).json({ error: e?.message ?? "Match engine failed" });
  } finally {
    client.release();
  }
});


/*--------------------------------------------------------------------------------------------*/
/*soumya till now*/

app.get("/api/alljobs", async (req, res) => {
  try {
    // Call the function from the new getAllJobs.ts file
    const jobs = await getAllJobs(); 
    return res.json(jobs);
  } catch (e: any) {
    console.error("Error in /api/jobs:", e);
    return res.status(500).json({ error: e?.message ?? "Failed to fetch jobs" });
  }
});

app.get("/api/allapplicants", async (req, res) => {
  try {
    const applicants = await getAllApplicants();
    return res.json(applicants);
  } catch (e: any) {
    console.error(e);
    return res.status(500).json({ error: e?.message ?? "Failed to fetch applicants" });
  }
});

















app.use("/api", (req, res) => {
  res.status(404).json({ error: "API route not found" });
});

app.listen(process.env.PORT || 8080, () =>
  console.log(`API on http://localhost:${process.env.PORT || 8080}`)
);
