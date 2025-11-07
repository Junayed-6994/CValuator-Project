import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';

export default function CandidatePage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const resp = await fetch(`/api/candidate/${id}`, { headers: { Accept: 'application/json' } });
        const json = await resp.json();
        if (!resp.ok) throw new Error(json.error || 'Failed');
        if (alive) setData(json);
      } catch (e) {
        if (alive) setErr(e.message);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [id]);

  if (loading) return <div className="container"><div className="card">Loading…</div></div>;
  if (err) return <div className="container"><div className="card" style={{color:'crimson'}}>Error: {err}</div></div>;
  if (!data) return null;

  const { contact, experience, skills, education, projects, certifications, achievements, languages } = data;

  return (
    <div className="container">
      <header className="site-header">
        <div className="brand">
          <h1>{contact?.name || 'Candidate'}</h1>
          <div className="tag muted">Candidate profile</div>
        </div>
        <nav className="nav">
          <Link to="/cv-parser" className="">Upload another CV</Link>
        </nav>
      </header>

      <div className="card" style={{marginTop:12}}>
        <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
          <div>
            <h2 style={{margin:0}}>{contact?.name || '(No name)'}</h2>
            <div className="muted" style={{marginTop:6}}>
              <strong>Email:</strong> {contact?.email || '—'} &nbsp; | &nbsp;
              <strong>Phone:</strong> {contact?.phone || '—'} &nbsp; | &nbsp;
              <strong>Location:</strong> {contact?.location || '—'}
            </div>
          </div>
        </div>

        {!!(contact?.links?.length) && (
          <div style={{marginTop:12}}>
            <strong>Links:</strong>
            <div style={{marginTop:6}}>
              {contact.links.map((l, i) => (
                <a key={i} href={l.url} target="_blank" rel="noreferrer" style={{marginRight:12,color:'var(--brand)'}}>
                  {l.platform || l.url}
                </a>
              ))}
            </div>
          </div>
        )}
      </div>

      <Section title="Experience">
        {experience?.length ? experience.map((e) => (
          <div key={e.experience_id} className="card" style={{marginTop:12}}>
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
              <div>
                <b>{e.title}</b> @ {e.company_name || '(Company)'}
                <div className="muted" style={{fontSize:14, marginTop:6}}>
                  {e.location || '—'} &nbsp; | &nbsp; {formatRange(e.start_date, e.end_date, e.is_current)}
                </div>
              </div>
            </div>
            {e.bullets?.length && (
              <ul style={{marginTop:10}}>
                {e.bullets.map((b,i) => <li key={i}>{b}</li>)}
              </ul>
            )}
          </div>
        )) : <div className="muted">No experience found.</div>}
      </Section>

      <Section title="Skills">
        {skills && Object.keys(skills).length ? (
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(200px,1fr))',gap:12}}>
            {Object.entries(skills).map(([k, arr]) => (
              <div key={k} className="card">
                <div style={{fontWeight:700,textTransform:'capitalize'}}>{k}</div>
                <div className="muted" style={{marginTop:6}}>{Array.isArray(arr) ? arr.join(', ') : '—'}</div>
              </div>
            ))}
          </div>
        ) : <div className="muted">No skills found.</div>}
      </Section>

      <Section title="Education">
        {education?.length ? education.map(ed => (
          <div key={ed.education_id} className="card" style={{marginTop:12}}>
            <b>{ed.degree || '(Degree)'}</b> — {ed.institute_name || '(Institution)'}
            {ed.graduation_year ? <div className="muted">Graduated: {formatYearMonth(ed.graduation_year, ed.graduation_month)}</div> : null}
            {ed.honors ? <div>Honors: {ed.honors}</div> : null}
            {ed.gpa ? <div>GPA: {ed.gpa}</div> : null}
          </div>
        )) : <div className="muted">No education found.</div>}
      </Section>

      <Section title="Projects">
        {projects?.length ? projects.map(p => (
          <div key={p.project_id} className="card" style={{marginTop:12}}>
            <b>{p.name}</b>
            {p.summary ? <div style={{marginTop:6}}>{p.summary}</div> : null}
            {(p.github_url || p.demo_url) ? (
              <div style={{marginTop:8}}>
                {p.github_url ? <a href={p.github_url} target="_blank" rel="noreferrer" style={{marginRight:12}}>GitHub</a> : null}
                {p.demo_url ? <a href={p.demo_url} target="_blank" rel="noreferrer">Demo</a> : null}
              </div>
            ) : null}
            {p.technologies?.length ? (
              <div className="muted" style={{marginTop:8}}>Tech: {p.technologies.join(', ')}</div>
            ) : null}
          </div>
        )) : <div className="muted">No projects found.</div>}
      </Section>

      <Section title="Certifications">
        {certifications?.length ? certifications.map(c => (
          <div key={c.certification_id} className="card" style={{marginTop:12}}>
            <b>{c.name}</b> {c.issuing_organization ? `— ${c.issuing_organization}` : ''}
            {(c.issue_date || c.expiry_date) ? (
              <div className="muted">{formatRange(c.issue_date, c.expiry_date, false)}</div>
            ) : null}
            {c.credential_url ? <div style={{marginTop:6}}><a href={c.credential_url} target="_blank" rel="noreferrer">{c.credential_id || 'Credential'}</a></div> : null}
          </div>
        )) : <div className="muted">No certifications found.</div>}
      </Section>

      <Section title="Achievements">
        {achievements?.length ? achievements.map(a => (
          <div key={a.achievement_id} className="card" style={{marginTop:12}}>
            <b>{a.title}</b>
            {a.date_received ? <div className="muted">{a.date_received}</div> : null}
            {a.description ? <div style={{marginTop:6}}>{a.description}</div> : null}
          </div>
        )) : <div className="muted">No achievements found.</div>}
      </Section>

      <Section title="Languages">
        {languages?.length ? languages.map(l => (
          <div key={l.language_id} className="card" style={{marginTop:12}}>
            <b>{l.language_name}</b> — <span className="muted">{l.proficiency_level || '—'}</span>
          </div>
        )) : <div className="muted">No languages found.</div>}
      </Section>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section style={{marginTop:20}}>
      <h2 style={{marginBottom:10}}>{title}</h2>
      <div>{children}</div>
    </section>
  );
}

function formatRange(start, end, isCurrent) {
  const s = start ? start : '—';
  const e = isCurrent ? 'Present' : (end || '—');
  return `${s} → ${e}`;
}

function formatYearMonth(year, month) {
  if (!year) return '—';
  if (!month) return String(year);
  return `${year}-${String(month).padStart(2,'0')}`;
}
