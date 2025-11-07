import { pool } from './db.js';

/**
 * Type definition for an applicant list item, including summary counts.
 */
export type ApplicantListItem = {
  contact_id: number;
  name: string;
  email: string | null;
  phone: string | null;
  location: string | null;
  created_at: string;
  updated_at: string;
  // Counts for quick overview
  experience_count: number;
  skills_count: number;
  education_count: number;
  projects_count: number;
};

/**
 * Fetches all applicants/candidates with summary information.
 * Includes counts of experience, skills, education, and projects.
 * Ordered by most recent applicant first.
 */
export async function getAllApplicants(): Promise<ApplicantListItem[]> {
  const client = await pool.connect();
  try {
    const query = `
      SELECT 
        c.contact_id,
        c.name,
        c.email,
        c.phone,
        c.location,
        c.created_at,
        c.updated_at,
        COUNT(DISTINCT e.experience_id) AS experience_count,
        COUNT(DISTINCT s.skill_id) AS skills_count,
        COUNT(DISTINCT ed.education_id) AS education_count,
        COUNT(DISTINCT p.project_id) AS projects_count
      FROM contact c
      LEFT JOIN experience e ON e.contact_id = c.contact_id
      LEFT JOIN skill s ON s.contact_id = c.contact_id
      LEFT JOIN education ed ON ed.contact_id = c.contact_id
      LEFT JOIN project p ON p.contact_id = c.contact_id
      GROUP BY c.contact_id, c.name, c.email, c.phone, c.location, c.created_at, c.updated_at
      ORDER BY c.created_at DESC;
    `;

    const result = await client.query(query);

    return result.rows.map((row: any) => ({
      contact_id: row.contact_id,
      name: row.name,
      email: row.email,
      phone: row.phone,
      location: row.location,
      created_at: row.created_at?.toISOString?.() ?? String(row.created_at),
      updated_at: row.updated_at?.toISOString?.() ?? String(row.updated_at),
      experience_count: Number(row.experience_count),
      skills_count: Number(row.skills_count),
      education_count: Number(row.education_count),
      projects_count: Number(row.projects_count),
    }));
  } catch (err) {
    console.error("Error fetching all applicants:", err);
    throw new Error(`Database error in getAllApplicants: ${err instanceof Error ? err.message : 'Unknown error'}`);
  } finally {
    client.release();
  }
}