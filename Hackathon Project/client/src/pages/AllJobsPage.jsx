import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const API = import.meta.env.VITE_API_BASE || 'http://localhost:8080';

export default function JobsPage() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch(`${API}/api/alljobs`, {
          headers: { Accept: 'application/json' }
        });
        const text = await res.text();
        if (text.trim().startsWith('<')) {
          throw new Error(`Expected JSON, got HTML. Check API base.`);
        }
        const json = JSON.parse(text);
        if (!res.ok) throw new Error(json.error || 'Failed to load jobs');
        if (alive) setJobs(json);
      } catch (e) {
        if (alive) setError(e.message);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  return (
    <DarkShell>
      <Header>
        <div>
          <h1 className="title">Job Posts</h1>
          <div className="subtle">All available positions</div>
        </div>
        <nav className="actions">
          <Link to="/" className="btn ghost">Home</Link>
          <Link to="/job" className="btn primary">Create New Job</Link>
        </nav>
      </Header>

      {loading && <Card>Loading jobs...</Card>}
      {error && <Card style={{ color: '#fda4af' }}>Error: {error}</Card>}

      {!loading && !error && jobs.length === 0 && (
        <Card>
          <div className="empty">
            <p>No jobs posted yet.</p>
            <Link to="/job" className="btn primary">Create First Job</Link>
          </div>
        </Card>
      )}

      {!loading && !error && jobs.length > 0 && (
        <div className="job-grid">
          {jobs.map((job) => (
            <JobCard key={job.job_id} job={job} />
          ))}
        </div>
      )}

      <style>{css}</style>
    </DarkShell>
  );
}

function JobCard({ job }) {
  const {
    job_id,
    title,
    company_name,
    department,
    employment_type,
    location,
    summary,
    created_at,
    responsibilities_count,
    requirements_count,
    benefits_count
  } = job;

  return (
    <Link to={`/jobdetail/${job_id}`} className="job-card">
      <div className="job-header">
        <h3 className="job-title">{title}</h3>
        {company_name && <div className="company-name">{company_name}</div>}
      </div>

      <div className="job-meta">
        {employment_type && <span className="badge">{employment_type}</span>}
        {location && <span className="badge">{location}</span>}
        {department && <span className="badge">{department}</span>}
      </div>

      {summary && (
        <p className="job-summary">
          {summary.length > 150 ? `${summary.slice(0, 150)}...` : summary}
        </p>
      )}

      <div className="job-counts">
        <div className="count-item">
          <span className="count-num">{responsibilities_count}</span>
          <span className="count-label">Responsibilities</span>
        </div>
        <div className="count-item">
          <span className="count-num">{requirements_count}</span>
          <span className="count-label">Requirements</span>
        </div>
        <div className="count-item">
          <span className="count-num">{benefits_count}</span>
          <span className="count-label">Benefits</span>
        </div>
      </div>

      <div className="job-footer">
        <span className="posted-date">
          Posted {new Date(created_at).toLocaleDateString()}
        </span>
        <span className="view-link">View Details →</span>
      </div>
    </Link>
  );
}

/* Reusable Components */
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

function Card({ children, style }) {
  return <section className="card" style={style}>{children}</section>;
}

/* CSS */
const css = `
.dark-root {
  --bg: #0b0f14;
  --panel: #111722;
  --text: #e5eef9;
  --muted: #9fb3c8;
  --brand: #59a6ff;
  --border: #1e2a3a;
  --shadow: 0 10px 30px rgba(0,0,0,.35);
  background: radial-gradient(1200px 600px at 20% -10%, #0f1623 0%, var(--bg) 60%),
              radial-gradient(1000px 500px at 120% -20%, #0c1220 0%, transparent 60%),
              var(--bg);
  min-height: 100vh;
  color: var(--text);
}

.container { max-width: 1200px; margin: 0 auto; padding: 28px 18px 80px; }

.header {
  display: flex; align-items: center; justify-content: space-between; gap: 16px;
  margin-bottom: 32px; padding: 18px 22px; border: 1px solid var(--border);
  background: linear-gradient(180deg, rgba(24,32,48,.7), rgba(16,22,34,.7));
  border-radius: 14px; box-shadow: var(--shadow);
}

.title { margin: 0; font-size: 28px; letter-spacing: .2px; }
.subtle { color: var(--muted); font-size: 14px; margin-top: 4px; }

.actions { display: flex; gap: 10px; flex-wrap: wrap; }

.btn {
  appearance: none; border: 1px solid var(--border); background: var(--panel);
  color: var(--text); padding: 10px 16px; border-radius: 10px; cursor: pointer;
  transition: .15s transform ease, .15s background ease, .15s border-color ease;
  text-decoration: none; display: inline-block; font-size: 14px;
}
.btn:hover { transform: translateY(-1px); border-color: #2a3b52; background: #152033; }
.btn.primary { border-color: var(--brand); background: #0f1b2e; }
.btn.primary:hover { background: #12243f; }
.btn.ghost { background: transparent; }

.card {
  background: radial-gradient(400px 300px at 10% 0%, #111a2a, var(--panel));
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 24px;
  box-shadow: var(--shadow);
  text-align: center;
}

.empty p { margin: 0 0 16px 0; color: var(--muted); }

.job-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
  gap: 20px;
}

.job-card {
  background: radial-gradient(400px 300px at 10% 0%, #111a2a, var(--panel));
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 20px;
  box-shadow: var(--shadow);
  transition: .2s transform ease, .2s border-color ease, .2s box-shadow ease;
  text-decoration: none;
  color: var(--text);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.job-card:hover {
  transform: translateY(-4px);
  border-color: var(--brand);
  box-shadow: 0 15px 40px rgba(0,0,0,.5), 0 0 0 1px var(--brand);
}

.job-header {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.job-title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: .3px;
  color: #d7e6fb;
}

.company-name {
  color: var(--brand);
  font-size: 14px;
  font-weight: 600;
}

.job-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.badge {
  background: #0f2037;
  border: 1px solid #24405f;
  color: #cfe6ff;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
}

.job-summary {
  margin: 0;
  color: var(--muted);
  font-size: 14px;
  line-height: 1.6;
  flex: 1;
}

.job-counts {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
  padding: 12px 0;
  border-top: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
}

.count-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.count-num {
  font-size: 20px;
  font-weight: 700;
  color: var(--brand);
}

.count-label {
  font-size: 11px;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: .5px;
}

.job-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
}

.posted-date {
  color: var(--muted);
}

.view-link {
  color: var(--brand);
  font-weight: 600;
}
`;