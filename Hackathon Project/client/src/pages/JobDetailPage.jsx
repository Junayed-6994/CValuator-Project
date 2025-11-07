import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';

const API = import.meta.env.VITE_API_BASE || 'http://localhost:8080';

export default function JobDetailPage() {
  const { jobId } = useParams();
  const [job, setJob] = useState(null);
  const [err, setErr] = useState(null);
  const [loading, setLoading] = useState(true);


  const [finding, setFinding] = useState(false);
  const [matches, setMatches] = useState(null);
  const [matchErr, setMatchErr] = useState(null);


  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch(`${API}/api/job/${jobId}`, { headers: { Accept: 'application/json' } });
        const text = await res.text();
        if (text.trim().startsWith('<')) throw new Error(`Expected JSON, got HTML. Check proxy/API base. First 100 chars: ${text.slice(0,100)}`);
        const json = JSON.parse(text);
        if (!res.ok) throw new Error(json.error || 'Failed to load job');
        if (alive) setJob(json);
      } catch (e) {
        if (alive) setErr(e.message);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, [jobId]);

  const onFindCandidates = async () => {
    setFinding(true); setMatchErr(null); setMatches(null);
    try {
      const res = await fetch(`${API}/api/job/${jobId}/matches`, { headers: { Accept: 'application/json' } });
      const text = await res.text();
      if (text.trim().startsWith('<')) throw new Error(`Expected JSON, got HTML. Check proxy/API base. First 100 chars: ${text.slice(0,100)}`);
      const json = JSON.parse(text);
      if (!res.ok) throw new Error(json.error || 'Failed to compute matches');
      setMatches(json);
    } catch (e) {
      setMatchErr(e.message);
    } finally {
      setFinding(false);
    }
  };

  if (loading) return <DarkShell><Card>Loading…</Card></DarkShell>;
  if (err) return <DarkShell><Card style={{color:'#fda4af'}}>Error: {err}</Card></DarkShell>;
  if (!job) return null;

  const {
    title,
    company_name,
    department,
    employment_type,
    location,
    summary,
    responsibilities = [],
    must_have_requirements = [],
    nice_to_have_requirements = [],
    min_qualifications = [],
    preferred_qualifications = [],
    benefits = [],
    compensation,
    application_instructions,
    equal_opportunity_statement,
    created_at
  } = job;

  const copyMarkdown = async () => {
    const lines = [];
    lines.push(`# ${title}`);
    if (company_name) lines.push(`**Company:** ${company_name}`);
    if (department) lines.push(`**Department:** ${department}`);
    const meta = [employment_type, location].filter(Boolean).join(' · ');
    if (meta) lines.push(`**Details:** ${meta}`);
    if (summary) { lines.push('\n## Summary'); lines.push(summary); }
    renderListMD(lines, 'Responsibilities', responsibilities);
    renderListMD(lines, 'Minimum Requirements', must_have_requirements);
    renderListMD(lines, 'Recommended', nice_to_have_requirements);
    renderListMD(lines, 'Minimum Qualifications', min_qualifications);
    renderListMD(lines, 'Preferred Qualifications', preferred_qualifications);
    renderListMD(lines, 'Benefits', benefits);
    if (compensation) { lines.push('\n## Compensation'); lines.push(compensation); }
    if (application_instructions) { lines.push('\n## How to Apply'); lines.push(application_instructions); }
    if (equal_opportunity_statement) { lines.push('\n## Equal Opportunity'); lines.push(equal_opportunity_statement); }
    await navigator.clipboard.writeText(lines.join('\n'));
    alert('Copied as Markdown');
  };

  return (
    <DarkShell>
      <Header>
        <div>
          <h1 className="title">{title}</h1>
          <div className="subtle">
            {company_name ? `${company_name} • ` : ''}
            {employment_type || 'Role'}{location ? ` • ${location}` : ''}
          </div>
          {created_at && <div className="subtle" style={{marginTop:4}}>Posted: {new Date(created_at).toLocaleString()}</div>}
        </div>
        <nav className="actions">
          <Link to="/job" className="btn ghost">Generate New</Link>
          <Link to="/cv-parser" className="btn ghost">Parse CV</Link>
          <button onClick={copyMarkdown} className="btn primary">Copy Markdown</button>

          <button onClick={onFindCandidates} className="btn primary" style={{fontWeight:700}}>
            {finding ? 'Finding candidates…' : 'Find Appropriate Candidates'}
          </button>
        </nav>
      </Header>

      <Grid>
        <Card>
          {department && <Meta label="Department" value={department} />}
          {location && <Meta label="Location" value={location} />}
          {employment_type && <Meta label="Type" value={employment_type} />}
          {company_name && <Meta label="Company" value={company_name} />}
          {compensation && <Meta label="Compensation" value={compensation} />}
        </Card>

        {summary && (
          <Card>
            <SectionTitle>Summary</SectionTitle>
            <p className="body">{summary}</p>
          </Card>
        )}

        <ListCard title="Responsibilities" items={responsibilities} />
        <ListCard title="Minimum Requirements" items={must_have_requirements} />
        <ListCard title="Recommended" items={nice_to_have_requirements} />
        <ListCard title="Minimum Qualifications" items={min_qualifications} />
        <ListCard title="Preferred Qualifications" items={preferred_qualifications} />
        <ListCard title="Benefits" items={benefits} />

        {application_instructions && (
          <Card>
            <SectionTitle>How to Apply</SectionTitle>
            <p className="body">{application_instructions}</p>
          </Card>
        )}

        {equal_opportunity_statement && (
          <Card>
            <SectionTitle>Equal Opportunity</SectionTitle>
            <p className="body">{equal_opportunity_statement}</p>
          </Card>
        )}

        <MatchesPanel matches={matches} matchErr={matchErr} />

      </Grid>

      <style>{css}</style>
    </DarkShell>
  );
}

/* ---------- tiny “design system” components ---------- */

function DarkShell({ children }) {
  return (
    <div className="dark-root">
      <div className="container">{children}</div>
    </div>
  );
}

function Header({ children }) {
  return <header className="header">{children}</header>;
}

function Grid({ children }) {
  return <div className="grid">{children}</div>;
}

function Card({ children, style }) {
  return <section className="card" style={style}>{children}</section>;
}

function SectionTitle({ children }) {
  return <h2 className="section">{children}</h2>;
}

function Meta({ label, value }) {
  return (
    <div className="meta">
      <span className="meta-k">{label}</span>
      <span className="meta-v">{value}</span>
    </div>
  );
}

function ListCard({ title, items }) {
  if (!items?.length) return null;
  return (
    <Card>
      <SectionTitle>{title}</SectionTitle>
      <ul className="list">
        {items.map((x, i) => <li key={i}>{x}</li>)}
      </ul>
    </Card>
  );
}

/* ---------- helpers ---------- */

function renderListMD(lines, title, items) {
  if (!items?.length) return;
  lines.push(`\n## ${title}`);
  items.forEach(x => lines.push(`- ${x}`));
}


function MatchesPanel({ matches, matchErr }) {
  if (matchErr) return <Card style={{color:'#fda4af'}}>Match error: {matchErr}</Card>;
  if (!matches) return null;

  const strong = matches.strong_matches ?? [];
  const partial = matches.partial_matches ?? [];

  return (
    <>
      <Card>
        <SectionTitle>✅ Candidates fulfilling all criteria</SectionTitle>
        {!strong.length ? <div className="subtle">No strong matches found.</div> : (
          <div className="cards">
            {strong.map((c) => (
              <CandidateCard key={`s-${c.contact_id}`} data={c} />
            ))}
          </div>
        )}
      </Card>

      <Card>
        <SectionTitle>🟨 Candidates meeting some criteria (needs improvement)</SectionTitle>
        {!partial.length ? <div className="subtle">No partial matches found.</div> : (
          <div className="cards">
            {partial.map((c) => (
              <CandidateCard key={`p-${c.contact_id}`} data={c} showMissing />
            ))}
          </div>
        )}
      </Card>
    </>
  );
}

function CandidateCard({ data, showMissing = false }) {
  // The LLM only returns IDs & analysis. Link to the full profile page.
  return (
    <div className="cand">
      <div className="cand-line">
        <div className="cand-title">Contact #{data.contact_id}</div>
        <div className="score">Score {Math.round(data.score)}</div>
      </div>
      {data.reasons && <div className="muted" style={{marginTop:6}}>{data.reasons}</div>}
      {showMissing && data.missing_skills?.length ? (
        <div style={{marginTop:8}}>
          <div className="subtle" style={{marginBottom:6}}>Missing skills</div>
          <div className="tags">
            {data.missing_skills.map((m, i) => <span key={i} className="tag">{m}</span>)}
          </div>
        </div>
      ) : null}
      <div style={{marginTop:10}}>
        <Link className="btn ghost" to={`/candidate/${data.contact_id}`}>Open candidate</Link>
      </div>
    </div>
  );
}

/* ---------- minimal CSS (dark, sleek) ---------- */

const css = `
.dark-root {
  --bg: #0b0f14;
  --panel: #111722;
  --panel-2: #0e141d;
  --text: #e5eef9;
  --muted: #9fb3c8;
  --brand: #59a6ff;
  --brand-2: #3B82F6;
  --border: #1e2a3a;
  --shadow: 0 10px 30px rgba(0,0,0,.35);
  background: radial-gradient(1200px 600px at 20% -10%, #0f1623 0%, var(--bg) 60%),
              radial-gradient(1000px 500px at 120% -20%, #0c1220 0%, transparent 60%),
              var(--bg);
  min-height: 100vh;
  color: var(--text);
}

.container { max-width: 1080px; margin: 0 auto; padding: 28px 18px 80px; }

.header {
  display: flex; align-items: center; justify-content: space-between; gap: 16px;
  margin-bottom: 20px; padding: 18px 22px; border: 1px solid var(--border);
  background: linear-gradient(180deg, rgba(24,32,48,.7), rgba(16,22,34,.7));
  border-radius: 14px; box-shadow: var(--shadow);
}

.title { margin: 0; font-size: 26px; letter-spacing: .2px; }
.subtle { color: var(--muted); font-size: 14px; }

.actions { display: flex; gap: 10px; flex-wrap: wrap; }

.btn {
  appearance: none; border: 1px solid var(--border); background: var(--panel);
  color: var(--text); padding: 8px 12px; border-radius: 10px; cursor: pointer;
  transition: .15s transform ease, .15s background ease, .15s border-color ease;
}
.btn:hover { transform: translateY(-1px); border-color: #2a3b52; background: #152033; }
.btn.primary { border-color: var(--brand); background: #0f1b2e; }
.btn.primary:hover { background: #12243f; }
.btn.ghost { background: transparent; }

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 14px;
}

.card {
  background: radial-gradient(400px 300px at 10% 0%, #111a2a, var(--panel));
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 16px 18px;
  box-shadow: var(--shadow);
}

.section {
  margin: 0 0 8px 0;
  font-size: 16px;
  letter-spacing: .3px;
  color: #d7e6fb;
}

.body { margin: 4px 0 0 0; color: var(--text); }

.meta { display: grid; grid-template-columns: 160px 1fr; gap: 6px; padding: 6px 0; }
.meta-k { color: var(--muted); }
.meta-v { color: var(--text); }

.list { margin: 6px 0 0 18px; padding: 0; }
.list li { margin: 4px 0; }

.cards { display:grid; grid-template-columns: repeat(auto-fit, minmax(260px,1fr)); gap: 12px; }
.cand {
  border: 1px solid var(--border);
  border-radius: 12px;
  padding: 12px;
  background: linear-gradient(180deg, rgba(26,36,54,.7), rgba(20,28,42,.7));
}
.cand-line { display:flex; justify-content:space-between; align-items:center; gap:10px; }
.cand-title { font-weight:700; }
.score { color:#a7f3d0; font-weight:700; }
.tags { display:flex; flex-wrap:wrap; gap:6px; }
.tag { border:1px solid #24405f; background:#0f2037; color:#cfe6ff; border-radius:999px; padding:2px 8px; font-size:12px; }

`;
