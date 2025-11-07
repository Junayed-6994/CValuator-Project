import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const API = import.meta.env.VITE_API_BASE || 'http://localhost:8080';

export default function ApplicantsPage() {
  const [applicants, setApplicants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch(`${API}/api/allapplicants`, {
          headers: { Accept: 'application/json' }
        });
        const text = await res.text();
        if (text.trim().startsWith('<')) {
          throw new Error(`Expected JSON, got HTML. Check API base.`);
        }
        const json = JSON.parse(text);
        if (!res.ok) throw new Error(json.error || 'Failed to load applicants');
        if (alive) setApplicants(json);
      } catch (e) {
        if (alive) setError(e.message);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  const filteredApplicants = applicants.filter(app => {
    const term = searchTerm.toLowerCase();
    return (
      app.name?.toLowerCase().includes(term) ||
      app.email?.toLowerCase().includes(term) ||
      app.location?.toLowerCase().includes(term)
    );
  });

  return (
    <DarkShell>
      <Header>
        <div>
          <h1 className="title">Applicants</h1>
          <div className="subtle">{applicants.length} candidates in database</div>
        </div>
        <nav className="actions">
          <Link to="/" className="btn ghost">Home</Link>
          <Link to="/cv-parser" className="btn primary">Add New Applicant</Link>
        </nav>
      </Header>

      {!loading && !error && applicants.length > 0 && (
        <SearchBar value={searchTerm} onChange={setSearchTerm} />
      )}

      {loading && <Card>Loading applicants...</Card>}
      {error && <Card style={{ color: '#fda4af' }}>Error: {error}</Card>}

      {!loading && !error && applicants.length === 0 && (
        <Card>
          <div className="empty">
            <p>No applicants yet.</p>
            <Link to="/cv-parser" className="btn primary">Add First Applicant</Link>
          </div>
        </Card>
      )}

      {!loading && !error && filteredApplicants.length === 0 && searchTerm && (
        <Card>
          <div className="empty">
            <p>No applicants match "{searchTerm}"</p>
          </div>
        </Card>
      )}

      {!loading && !error && filteredApplicants.length > 0 && (
        <div className="applicant-grid">
          {filteredApplicants.map((applicant) => (
            <ApplicantCard key={applicant.contact_id} applicant={applicant} />
          ))}
        </div>
      )}

      <style>{css}</style>
    </DarkShell>
  );
}

function SearchBar({ value, onChange }) {
  return (
    <div className="search-bar">
      <input
        type="text"
        placeholder="Search by name, email, or location..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="search-input"
      />
    </div>
  );
}

function ApplicantCard({ applicant }) {
  const {
    contact_id,
    name,
    email,
    phone,
    location,
    created_at,
    experience_count,
    skills_count,
    education_count,
    projects_count
  } = applicant;

  return (
    <Link to={`/candidate/${contact_id}`} className="applicant-card">
      <div className="applicant-header">
        <div className="avatar">
          {name ? name.charAt(0).toUpperCase() : '?'}
        </div>
        <div className="applicant-info">
          <h3 className="applicant-name">{name || 'Unknown'}</h3>
          {email && <div className="applicant-email">{email}</div>}
        </div>
      </div>

      <div className="applicant-details">
        {phone && (
          <div className="detail-row">
            <span className="detail-icon">📱</span>
            <span className="detail-text">{phone}</span>
          </div>
        )}
        {location && (
          <div className="detail-row">
            <span className="detail-icon">📍</span>
            <span className="detail-text">{location}</span>
          </div>
        )}
      </div>

      <div className="applicant-counts">
        <div className="count-item">
          <span className="count-num">{experience_count}</span>
          <span className="count-label">Experience</span>
        </div>
        <div className="count-item">
          <span className="count-num">{skills_count}</span>
          <span className="count-label">Skills</span>
        </div>
        <div className="count-item">
          <span className="count-num">{education_count}</span>
          <span className="count-label">Education</span>
        </div>
        <div className="count-item">
          <span className="count-num">{projects_count}</span>
          <span className="count-label">Projects</span>
        </div>
      </div>

      <div className="applicant-footer">
        <span className="added-date">
          Added {new Date(created_at).toLocaleDateString()}
        </span>
        <span className="view-link">View Profile →</span>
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
  margin-bottom: 24px; padding: 18px 22px; border: 1px solid var(--border);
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
  text-decoration: none; display: inline-block; font-size: 14px; font-weight: 500;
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

.search-bar {
  margin-bottom: 24px;
}

.search-input {
  width: 100%;
  padding: 14px 18px;
  background: var(--panel);
  border: 1px solid var(--border);
  border-radius: 12px;
  color: var(--text);
  font-size: 15px;
  transition: .15s border-color ease;
}

.search-input:focus {
  outline: none;
  border-color: var(--brand);
}

.search-input::placeholder {
  color: var(--muted);
}

.applicant-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 18px;
}

.applicant-card {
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
  gap: 16px;
}

.applicant-card:hover {
  transform: translateY(-4px);
  border-color: var(--brand);
  box-shadow: 0 15px 40px rgba(0,0,0,.5), 0 0 0 1px var(--brand);
}

.applicant-header {
  display: flex;
  align-items: center;
  gap: 14px;
}

.avatar {
  width: 56px;
  height: 56px;
  background: linear-gradient(135deg, var(--brand), #3B82F6);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 24px;
  font-weight: 700;
  color: white;
  flex-shrink: 0;
}

.applicant-info {
  flex: 1;
  min-width: 0;
}

.applicant-name {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: #d7e6fb;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.applicant-email {
  color: var(--muted);
  font-size: 13px;
  margin-top: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.applicant-details {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 0;
  border-top: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
}

.detail-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 14px;
  color: var(--muted);
}

.detail-icon {
  font-size: 16px;
}

.detail-text {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.applicant-counts {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}

.count-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.count-num {
  font-size: 18px;
  font-weight: 700;
  color: var(--brand);
}

.count-label {
  font-size: 10px;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: .5px;
  text-align: center;
}

.applicant-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  padding-top: 8px;
  border-top: 1px solid var(--border);
}

.added-date {
  color: var(--muted);
}

.view-link {
  color: var(--brand);
  font-weight: 600;
}
`;