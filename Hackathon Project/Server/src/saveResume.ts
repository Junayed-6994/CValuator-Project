import { pool } from './db.js';

type Resume = {
  contact?: { name?: string; email?: string; phone?: string; location?: string; links?: string[] };
  experience: Array<{
    company: string; title: string;
    start_date?: string; end_date?: string; location?: string; bullets?: string[];
  }>;
  education: Array<{ degree?: string; institute?: string; year?: string }>;
  skills?: { primary?: string[]; secondary?: string[] };
  projects?: Array<{ name?: string; summary?: string; tech?: string[] }>;
};

function parseYearMonthToDate(s?: string): string | null {
  // expects YYYY-MM (your Gemini prompt enforces this). Use first-of-month.
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const [_, y, mo] = m;
  return `${y}-${mo}-01`;
}

async function upsertCompany(client: any, name: string): Promise<number | null> {
  if (!name?.trim()) return null;
  // Try find existing
  const found = await client.query('SELECT company_id FROM company WHERE name = $1', [name.trim()]);
  if (found.rowCount) return found.rows[0].company_id;
  // Insert new
  const ins = await client.query(
    'INSERT INTO company (name) VALUES ($1) RETURNING company_id',
    [name.trim()]
  );
  return ins.rows[0].company_id;
}

async function upsertInstitution(client: any, name?: string): Promise<number | null> {
  if (!name?.trim()) return null;
  const found = await client.query('SELECT institution_id FROM institution WHERE name = $1', [name.trim()]);
  if (found.rowCount) return found.rows[0].institution_id;
  const ins = await client.query(
    'INSERT INTO institution (name) VALUES ($1) RETURNING institution_id',
    [name.trim()]
  );
  return ins.rows[0].institution_id;
}

async function getSkillCategoryId(client: any, name: string): Promise<number> {
  // Try to find existing category
  const r = await client.query('SELECT category_id FROM skill_category WHERE name = $1', [name]);
  if (r.rowCount) return r.rows[0].category_id;
  // If missing, insert it (helpful for fresh DBs) and return the new id
  const ins = await client.query(
    'INSERT INTO skill_category (name) VALUES ($1) RETURNING category_id',
    [name]
  );
  return ins.rows[0].category_id;
}

export async function saveResumeToDb(resume: Resume) {
  // Resilient extractor: attempt to pull JSON-like content out of a string
  function extractAndRepairJson(s: string): any {
    if (!s || typeof s !== 'string') return null;
    // Strip common HTML tags if the model returned a snippet of HTML
    const stripped = s.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
                      .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
                      .replace(/<[^>]+>/g, ' ');

    // Find first JSON object or array
    const jsonMatch = stripped.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
    let candidate = jsonMatch ? jsonMatch[0] : stripped;

    // Common repairs:
    //  - remove trailing commas before } or ]
    candidate = candidate.replace(/,\s*([}\]])/g, '$1');
    //  - replace single quotes for keys/strings to double quotes if needed
    const hasDouble = /"/.test(candidate);
    const hasSingle = /'/.test(candidate);
    if (!hasDouble && hasSingle) {
      candidate = candidate.replace(/'/g, '"');
    }

    // Attempt parse
    try {
      return JSON.parse(candidate);
    } catch (err) {
      // Give up; return null to let sanitizer throw a descriptive error
      return null;
    }
  }

  // Basic defensive validation / sanitization of the parsed resume object.
  // Protects the DB layer from unexpected model output (HTML, string, null, etc.)
  function sanitizeResume(r: any): Resume {
    if (!r || typeof r !== 'object') throw new Error('Invalid resume: expected an object');

    const safe: Resume = {
      contact: {
        name: r.contact?.name ?? null,
        email: r.contact?.email ?? null,
        phone: r.contact?.phone ?? null,
        location: r.contact?.location ?? null,
        links: Array.isArray(r.contact?.links) ? r.contact.links.filter((x: any) => !!x) : []
      },
      experience: Array.isArray(r.experience) ? r.experience.map((e: any) => ({
        company: e?.company ?? null,
        title: e?.title ?? null,
        start_date: e?.start_date ?? null,
        end_date: e?.end_date ?? null,
        location: e?.location ?? null,
        bullets: Array.isArray(e?.bullets) ? e.bullets.map((b: any) => String(b)) : []
      })) : [],
      education: Array.isArray(r.education) ? r.education.map((ed: any) => ({
        degree: ed?.degree ?? null,
        institute: ed?.institute ?? null,
        year: ed?.year ?? null
      })) : [],
      skills: {
        primary: Array.isArray(r.skills?.primary) ? r.skills.primary.map((s: any) => String(s)) : [],
        secondary: Array.isArray(r.skills?.secondary) ? r.skills.secondary.map((s: any) => String(s)) : []
      },
      projects: Array.isArray(r.projects) ? r.projects.map((p: any) => ({
        name: p?.name ?? null,
        summary: p?.summary ?? null,
        tech: Array.isArray(p?.tech) ? p.tech.map((t: any) => String(t)) : []
      })) : []
    };

    // Minimal sanity: at least contact or one experience/education/skill/project should exist
    const hasContent = (safe.contact && (safe.contact.name || safe.contact.email || safe.contact.phone))
      || (safe.experience && safe.experience.length > 0)
      || (safe.education && safe.education.length > 0)
      || (safe.skills && ((safe.skills.primary && safe.skills.primary.length > 0) || (safe.skills.secondary && safe.skills.secondary.length > 0)))
      || (safe.projects && safe.projects.length > 0);
    if (!hasContent) throw new Error('Resume appears empty or malformed');
    return safe;
  }

  // If resume is a string (raw model output), attempt to extract/repair JSON first
  let parsedResume: any = resume;
  if (typeof resume === 'string') {
    const maybe = extractAndRepairJson(resume);
    if (maybe) parsedResume = maybe;
  }
  const cleanResume = sanitizeResume(parsedResume);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1) contact
  const contactRes = await client.query(
      `INSERT INTO contact (name, phone, location, email)
       VALUES ($1,$2,$3,$4)
       RETURNING contact_id`,
      [
    cleanResume.contact?.name ?? null,
    cleanResume.contact?.phone ?? null,
    cleanResume.contact?.location ?? null,
    cleanResume.contact?.email ?? null
      ]
    );
    const contactId = contactRes.rows[0].contact_id as number;

    // 1b) contact links
  for (const url of cleanResume.contact?.links ?? []) {
      const platform = detectPlatform(url); // naive helper below
      await client.query(
        `INSERT INTO contact_link (contact_id, url, platform) VALUES ($1,$2,$3)`,
        [contactId, url, platform]
      );
    }

    // 2) experience + bullets (+ normalize company)
    let expOrder = 0;
  for (const exp of cleanResume.experience ?? []) {
      const companyId = await upsertCompany(client, exp.company);
      const startDate = parseYearMonthToDate(exp.start_date);
      const endDate = parseYearMonthToDate(exp.end_date);
      const isCurrent = !endDate; // if no end_date => current

      const expIns = await client.query(
        `INSERT INTO experience
          (contact_id, company_id, company_name, title, start_date, end_date, location, is_current, display_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         RETURNING experience_id`,
        [
          contactId,
          companyId,
          exp.company ?? null,
          exp.title ?? null,
          startDate, // DATE or null
          endDate,   // DATE or null
          exp.location ?? null,
          isCurrent,
          expOrder++
        ]
      );

      const expId = expIns.rows[0].experience_id as number;
      let bulletOrder = 0;
  for (const b of exp.bullets ?? []) {
        await client.query(
          `INSERT INTO experience_bullet (experience_id, bullet_text, display_order)
           VALUES ($1,$2,$3)`,
          [expId, b, bulletOrder++]
        );
      }
    }

    // 3) skills → categories
    if (cleanResume.skills) {
      const primaryId = await getSkillCategoryId(client, 'primary');
      const secondaryId = await getSkillCategoryId(client, 'secondary');

      let order = 0;
      for (const s of cleanResume.skills.primary ?? []) {
        await client.query(
          `INSERT INTO skill (contact_id, category_id, skill_name, display_order)
           VALUES ($1,$2,$3,$4)`,
          [contactId, primaryId, s, order++]
        );
      }
      order = 0;
      for (const s of cleanResume.skills.secondary ?? []) {
        await client.query(
          `INSERT INTO skill (contact_id, category_id, skill_name, display_order)
           VALUES ($1,$2,$3,$4)`,
          [contactId, secondaryId, s, order++]
        );
      }
    }

    // 4) education (+ normalize institution)
    let eduOrder = 0;
  for (const ed of cleanResume.education ?? []) {
      const instId = await upsertInstitution(client, ed.institute);
      const year = ed.year ? parseInt(ed.year) : null;

      await client.query(
        `INSERT INTO education
          (contact_id, institution_id, institute_name, degree, graduation_year, display_order)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [
          contactId,
          instId,
          ed.institute ?? null,
          ed.degree ?? null,
          year,
          eduOrder++
        ]
      );
    }

    // 5) projects + technologies
    let projOrder = 0;
  for (const p of cleanResume.projects ?? []) {
      const ins = await client.query(
        `INSERT INTO project (contact_id, name, summary, display_order)
         VALUES ($1,$2,$3,$4)
         RETURNING project_id`,
        [contactId, p.name ?? null, p.summary ?? null, projOrder++]
      );
      const projectId = ins.rows[0].project_id as number;

      for (const t of p.tech ?? []) {
        await client.query(
          `INSERT INTO project_technology (project_id, technology)
           VALUES ($1,$2)`,
          [projectId, t]
        );
      }
    }

    await client.query('COMMIT');
    return { contactId };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

function detectPlatform(url: string): string | null {
  const u = url.toLowerCase();
  if (u.includes('linkedin.com')) return 'linkedin';
  if (u.includes('github.com')) return 'github';
  if (u.includes('behance.net')) return 'behance';
  if (u.includes('twitter.com') || u.includes('x.com')) return 'twitter';
  if (u.includes('portfolio') || u.includes('vercel.app') || u.includes('netlify.app')) return 'portfolio';
  return null;
}
