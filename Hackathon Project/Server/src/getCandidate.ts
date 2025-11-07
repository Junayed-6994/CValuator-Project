// server/src/getCandidate.ts
import { pool } from './db.js';

export type CandidateProfile = {
  contact: {
    contact_id: number;
    name: string | null;
    email: string | null;
    phone: string | null;
    location: string | null;
    links: Array<{ url: string; platform: string | null }>;
    created_at: string;
    updated_at: string;
  };
  experience: Array<{
    experience_id: number;
    company_id: number | null;
    company_name: string | null;
    title: string | null;
    start_date: string | null; // ISO yyyy-mm-dd
    end_date: string | null;
    is_current: boolean;
    location: string | null;
    bullets: string[];
  }>;
  skills: Record<string, string[]>; // { primary: [...], secondary: [...] }
  education: Array<{
    education_id: number;
    institute_name: string | null;
    institution_id: number | null;
    degree: string | null;
    graduation_year: number | null;
    graduation_month: number | null;
    gpa: number | null;
    honors: string | null;
  }>;
  projects: Array<{
    project_id: number;
    name: string;
    summary: string | null;
    github_url: string | null;
    demo_url: string | null;
    technologies: string[];
  }>;
  certifications: Array<{
    certification_id: number;
    name: string;
    issuing_organization: string | null;
    issue_date: string | null;
    expiry_date: string | null;
    credential_id: string | null;
    credential_url: string | null;
  }>;
  achievements: Array<{
    achievement_id: number;
    title: string;
    description: string | null;
    date_received: string | null;
    issuing_organization: string | null;
  }>;
  languages: Array<{
    language_id: number;
    language_name: string;
    proficiency_level: string | null;
  }>;
};

export async function getCandidateProfile(contactId: number): Promise<CandidateProfile | null> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Contact
    const contactQ = `
      SELECT contact_id, name, email, phone, location, created_at, updated_at
      FROM contact WHERE contact_id = $1
    `;
    const cRes = await client.query(contactQ, [contactId]);
    if (!cRes.rowCount) {
      await client.query('ROLLBACK');
      return null;
    }
    const contactRow = cRes.rows[0];

    // Links
    const linksRes = await client.query(
      `SELECT url, platform FROM contact_link WHERE contact_id = $1 ORDER BY link_id ASC`,
      [contactId]
    );

    // Experience
    const expRes = await client.query(
      `SELECT experience_id, company_id, company_name, title, start_date, end_date, location, is_current
       FROM experience
       WHERE contact_id = $1
       ORDER BY display_order ASC, start_date DESC NULLS LAST, experience_id ASC`,
      [contactId]
    );

    // Bullets per experience
    const bulletsRes = await client.query(
      `SELECT experience_id, bullet_text
       FROM experience_bullet
       WHERE experience_id = ANY($1::int[])
       ORDER BY display_order ASC, bullet_id ASC`,
      [expRes.rows.map(r => r.experience_id)]
    );
    const bulletsByExp = new Map<number, string[]>();
    for (const b of bulletsRes.rows) {
      const arr = bulletsByExp.get(b.experience_id) ?? [];
      arr.push(b.bullet_text);
      bulletsByExp.set(b.experience_id, arr);
    }

    // Skills (group by category name)
    const skillsRes = await client.query(
      `SELECT sc.name as category, s.skill_name
       FROM skill s
       JOIN skill_category sc ON sc.category_id = s.category_id
       WHERE s.contact_id = $1
       ORDER BY sc.name ASC, s.display_order ASC, s.skill_id ASC`,
      [contactId]
    );
    const skills: Record<string, string[]> = {};
    for (const r of skillsRes.rows) {
      const arr = skills[r.category] ?? [];
      arr.push(r.skill_name);
      skills[r.category] = arr;
    }

    // Education
    const eduRes = await client.query(
      `SELECT education_id, institute_name, institution_id, degree,
              graduation_year, graduation_month, gpa, honors
       FROM education
       WHERE contact_id = $1
       ORDER BY display_order ASC, graduation_year DESC NULLS LAST, education_id ASC`,
      [contactId]
    );

    // Projects
    const projRes = await client.query(
      `SELECT project_id, name, summary, github_url, demo_url
       FROM project
       WHERE contact_id = $1
       ORDER BY display_order ASC, project_id ASC`,
      [contactId]
    );
    const projIds = projRes.rows.map(r => r.project_id);
    const techRes = projIds.length
      ? await client.query(
          `SELECT project_id, technology
           FROM project_technology
           WHERE project_id = ANY($1::int[])
           ORDER BY project_tech_id ASC`,
          [projIds]
        )
      : { rows: [] as Array<{ project_id: number; technology: string }> };

    const techByProject = new Map<number, string[]>();
    for (const t of techRes.rows) {
      const arr = techByProject.get(t.project_id) ?? [];
      arr.push(t.technology);
      techByProject.set(t.project_id, arr);
    }

    // Certifications
    const certRes = await client.query(
      `SELECT certification_id, name, issuing_organization, issue_date, expiry_date,
              credential_id, credential_url
       FROM certification
       WHERE contact_id = $1
       ORDER BY certification_id ASC`,
      [contactId]
    );

    // Achievements
    const achRes = await client.query(
      `SELECT achievement_id, title, description, date_received, issuing_organization
       FROM achievement
       WHERE contact_id = $1
       ORDER BY achievement_id ASC`,
      [contactId]
    );

    // Languages
    const langRes = await client.query(
      `SELECT language_id, language_name, proficiency_level
       FROM language_proficiency
       WHERE contact_id = $1
       ORDER BY language_id ASC`,
      [contactId]
    );

    await client.query('COMMIT');

    return {
      contact: {
        contact_id: contactRow.contact_id,
        name: contactRow.name,
        email: contactRow.email,
        phone: contactRow.phone,
        location: contactRow.location,
        links: linksRes.rows,
        created_at: contactRow.created_at?.toISOString?.() ?? String(contactRow.created_at),
        updated_at: contactRow.updated_at?.toISOString?.() ?? String(contactRow.updated_at),
      },
      experience: expRes.rows.map((e: any) => ({
        ...e,
        start_date: e.start_date ? e.start_date.toISOString?.().slice(0, 10) : null,
        end_date: e.end_date ? e.end_date.toISOString?.().slice(0, 10) : null,
        bullets: bulletsByExp.get(e.experience_id) ?? []
      })),
      skills,
      education: eduRes.rows.map((ed: any) => ({
        ...ed
      })),
      projects: projRes.rows.map((p: any) => ({
        ...p,
        technologies: techByProject.get(p.project_id) ?? []
      })),
      certifications: certRes.rows,
      achievements: achRes.rows,
      languages: langRes.rows
    };
  } catch (err) {
    try { await pool.query('ROLLBACK'); } catch {}
    throw err;
  } 
}
