import { Link } from 'react-router-dom';

export default function HomePage() {
  return (
    <DarkShell>
      <Header>
        <div className="brand">
          <h1 className="title">RecruiTech</h1>
          <div className="subtitle">AI-Powered Recruitment Platform</div>
        </div>
      </Header>

      <main className="main-content">
        <section className="hero">
          <h2 className="hero-title">Welcome to Your Recruitment Hub</h2>
          <p className="hero-text">
            Streamline your hiring process with AI-powered CV parsing, job circular generation, and intelligent candidate matching.
          </p>
        </section>

        <div className="features-grid">
          {/* CV Parser Card */}
          <FeatureCard
            icon="📄"
            title="Parse CVs"
            description="Upload PDF resumes and automatically extract structured data using AI"
            linkTo="/cv-parser"
            linkText="Parse Resume"
            accent="blue"
          />

          {/* Job Circular Card */}
          <FeatureCard
            icon="💼"
            title="Create Job Posts"
            description="Generate professional job circulars with detailed requirements and benefits"
            linkTo="/job"
            linkText="Create Job"
            accent="purple"
          />

          {/* All Jobs Card */}
          <FeatureCard
            icon="📋"
            title="View All Jobs"
            description="Browse all posted positions and find the perfect candidates for each role"
            linkTo="/jobs"
            linkText="Browse Jobs"
            accent="green"
          />

          {/* All Candidates Card */}
          <FeatureCard
            icon="👥"
            title="View All Candidates"
            description="Explore your candidate database with detailed profiles and search functionality"
            linkTo="/applicants"
            linkText="View Candidates"
            accent="orange"
          />

          {/* Compare Card */}
          <FeatureCard
            icon="🔍"
            title="Compare Candidates"
            description="Match candidate profiles against job requirements to find the best fit"
            linkTo="/compare"
            linkText="Compare Now"
            accent="pink"
          />

          {/* About Card */}
          <FeatureCard
            icon="ℹ️"
            title="About Platform"
            description="Learn more about our AI-powered recruitment and matching technology"
            linkTo="/about"
            linkText="Learn More"
            accent="teal"
          />
        </div>
      </main>

      <style>{css}</style>
    </DarkShell>
  );
}

function FeatureCard({ icon, title, description, linkTo, linkText, accent }) {
  const accentColors = {
    blue: '#59a6ff',
    purple: '#a78bfa',
    green: '#34d399',
    orange: '#fb923c',
    pink: '#f472b6',
    teal: '#2dd4bf'
  };

  return (
    <div className="feature-card">
      <div className="feature-icon" style={{ background: `linear-gradient(135deg, ${accentColors[accent]}, ${accentColors[accent]}99)` }}>
        {icon}
      </div>
      <h3 className="feature-title">{title}</h3>
      <p className="feature-description">{description}</p>
      <Link to={linkTo} className="feature-link" style={{ borderColor: accentColors[accent], color: accentColors[accent] }}>
        {linkText} →
      </Link>
    </div>
  );
}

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
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

.container { 
  max-width: 1200px; 
  margin: 0 auto; 
  padding: 28px 18px 80px; 
}

.header {
  text-align: center;
  margin-bottom: 48px;
  padding: 32px 22px;
  border: 1px solid var(--border);
  background: linear-gradient(180deg, rgba(24,32,48,.7), rgba(16,22,34,.7));
  border-radius: 16px;
  box-shadow: var(--shadow);
}

.brand {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.title {
  margin: 0;
  font-size: 42px;
  font-weight: 800;
  letter-spacing: -0.5px;
  background: linear-gradient(135deg, var(--brand), #a78bfa);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

.subtitle {
  color: var(--muted);
  font-size: 16px;
  font-weight: 500;
}

.main-content {
  display: flex;
  flex-direction: column;
  gap: 40px;
}

.hero {
  text-align: center;
  padding: 32px 20px;
  background: radial-gradient(600px 400px at 50% 0%, rgba(89, 166, 255, 0.08), transparent);
  border-radius: 16px;
}

.hero-title {
  margin: 0 0 16px 0;
  font-size: 32px;
  font-weight: 700;
  color: #d7e6fb;
  letter-spacing: -0.3px;
}

.hero-text {
  margin: 0;
  font-size: 16px;
  color: var(--muted);
  line-height: 1.6;
  max-width: 600px;
  margin: 0 auto;
}

.features-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 20px;
}

.feature-card {
  background: radial-gradient(400px 300px at 10% 0%, #111a2a, var(--panel));
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 28px;
  box-shadow: var(--shadow);
  display: flex;
  flex-direction: column;
  gap: 16px;
  transition: .25s transform ease, .25s border-color ease, .25s box-shadow ease;
  position: relative;
  overflow: hidden;
}

.feature-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: linear-gradient(90deg, transparent, var(--brand), transparent);
  opacity: 0;
  transition: .25s opacity ease;
}

.feature-card:hover {
  transform: translateY(-6px);
  border-color: var(--brand);
  box-shadow: 0 20px 50px rgba(0,0,0,.5), 0 0 0 1px rgba(89, 166, 255, 0.3);
}

.feature-card:hover::before {
  opacity: 1;
}

.feature-icon {
  width: 64px;
  height: 64px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 32px;
  box-shadow: 0 8px 24px rgba(0,0,0,.3);
}

.feature-title {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
  color: #d7e6fb;
  letter-spacing: -0.2px;
}

.feature-description {
  margin: 0;
  font-size: 14px;
  color: var(--muted);
  line-height: 1.6;
  flex: 1;
}

.feature-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 12px 20px;
  border: 2px solid;
  border-radius: 10px;
  background: transparent;
  font-weight: 600;
  font-size: 14px;
  text-decoration: none;
  transition: .2s all ease;
  margin-top: 8px;
}

.feature-link:hover {
  transform: translateX(4px);
  background: rgba(89, 166, 255, 0.1);
}

@media (max-width: 768px) {
  .title {
    font-size: 32px;
  }
  
  .hero-title {
    font-size: 24px;
  }
  
  .features-grid {
    grid-template-columns: 1fr;
  }
}
`;