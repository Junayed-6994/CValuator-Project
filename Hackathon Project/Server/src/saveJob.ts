// src/saveJob.ts
import { Pool } from 'pg';

// Reuse your existing pool if you already have one (e.g., from db.ts).
// If you already export a shared pool elsewhere, import that instead of creating a new one here.
const pool = new Pool({
  connectionString: process.env.DATABASE_URL, // or use individual envs: PGHOST, PGUSER, etc.
  // ssl: { rejectUnauthorized: false } // if needed for cloud DBs
});

export type JobCircular = {
  title: string;
  department?: string;
  employment_type?: string;
  location?: string;
  summary?: string;
  responsibilities?: string[];
  must_have_requirements?: string[];
  nice_to_have_requirements?: string[];
  min_qualifications?: string[];
  preferred_qualifications?: string[];
  compensation?: string;
  benefits?: string[];
  application_instructions: string;
  equal_opportunity_statement?: string;

  // Optional if you want to save company info
  company_id?: number | null;
  company_name?: string | null;
};

export async function saveJobToDb(job: JobCircular): Promise<{ jobId: number }> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const insertJob = `
      INSERT INTO job (
        company_id, company_name, title, department, employment_type, location,
        summary, compensation, application_instructions, equal_opportunity_statement
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      RETURNING job_id;
    `;

    const jobVals = [
      job.company_id ?? null,
      job.company_name ?? null,
      job.title,
      job.department ?? null,
      job.employment_type ?? null,
      job.location ?? null,
      job.summary ?? null,
      job.compensation ?? null,
      job.application_instructions,
      job.equal_opportunity_statement ?? null
    ];

    const { rows } = await client.query(insertJob, jobVals);
    const jobId: number = rows[0].job_id;

    console.log('dhukse db te')

    // Responsibilities
    if (job.responsibilities?.length) {
      const q = `
        INSERT INTO job_responsibility (job_id, body, display_order)
        VALUES ($1, $2, $3)
      `;
      for (let i = 0; i < job.responsibilities.length; i++) {
        await client.query(q, [jobId, job.responsibilities[i], i]);
      }
    }

    // Requirements / Qualifications — one table, different kinds
    const insertReq = `
      INSERT INTO job_requirement (job_id, kind, body, display_order)
      VALUES ($1, $2, $3, $4)
    `;
    const addList = async (kind: 'must_have' | 'nice_to_have' | 'min_qualification' | 'preferred_qualification', arr?: string[]) => {
      if (!arr?.length) return;
      for (let i = 0; i < arr.length; i++) {
        await client.query(insertReq, [jobId, kind, arr[i], i]);
      }
    };

    await addList('must_have', job.must_have_requirements);
    await addList('nice_to_have', job.nice_to_have_requirements);
    await addList('min_qualification', job.min_qualifications);
    await addList('preferred_qualification', job.preferred_qualifications);

    // Benefits
    if (job.benefits?.length) {
      const q = `
        INSERT INTO job_benefit (job_id, body, display_order)
        VALUES ($1, $2, $3)
      `;
      for (let i = 0; i < job.benefits.length; i++) {
        await client.query(q, [jobId, job.benefits[i], i]);
      }
    }

    await client.query('COMMIT');
    return { jobId };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
