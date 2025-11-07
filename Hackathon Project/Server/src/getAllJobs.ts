import { pool } from './db.js';

/**
 * Type definition for a job list item, including summary counts for quick overview.
 */
export type JobListItem = {
  job_id: number;
  title: string;
  company_name: string | null;
  department: string | null;
  employment_type: string | null;
  location: string | null;
  summary: string | null;
  created_at: string;
  // Counts for quick overview
  responsibilities_count: number;
  requirements_count: number;
  benefits_count: number;
};

/**
 * Fetches all jobs with summary information suitable for a job listing page.
 * Includes counts of responsibilities, requirements, and benefits
 * Ordered by most recent job first.
 */
export async function getAllJobs(): Promise<JobListItem[]> {
  const client = await pool.connect();
  try {
    // The query uses LEFT JOINs and GROUP BY to efficiently fetch all jobs
    // and count the related entities (responsibilities, requirements, benefits)
    // in a single database round trip.
    const query = `
      SELECT 
        j.job_id,
        j.title,
        j.company_name,
        j.department,
        j.employment_type,
        j.location,
        j.summary,
        j.created_at,
        COUNT(DISTINCT jr.resp_id) AS responsibilities_count,
        COUNT(DISTINCT jreq.req_id) AS requirements_count,
        COUNT(DISTINCT jb.benefit_id) AS benefits_count
      FROM job j
      LEFT JOIN job_responsibility jr ON jr.job_id = j.job_id
      LEFT JOIN job_requirement jreq ON jreq.job_id = j.job_id
      LEFT JOIN job_benefit jb ON jb.job_id = j.job_id
      GROUP BY j.job_id, j.title, j.company_name, j.department, j.employment_type, j.location, j.summary, j.created_at
      ORDER BY j.created_at DESC;
    `;

    const result = await client.query(query);

    // Map the database rows to the JobListItem TypeScript type
    return result.rows.map((row: any) => ({
      job_id: row.job_id,
      title: row.title,
      company_name: row.company_name,
      department: row.department,
      employment_type: row.employment_type,
      location: row.location,
      summary: row.summary,
      // Convert timestamps to ISO string format, handling potential nulls
      created_at: row.created_at?.toISOString?.() ?? String(row.created_at),
      // Ensure counts are treated as numbers
      responsibilities_count: Number(row.responsibilities_count),
      requirements_count: Number(row.requirements_count),
      benefits_count: Number(row.benefits_count),
    }));
  } catch (err) {
    console.error("Error fetching all jobs:", err);
    throw new Error(`Database error in getAllJobs: ${err instanceof Error ? err.message : 'Unknown error'}`);
  } finally {
    client.release();
  }
}