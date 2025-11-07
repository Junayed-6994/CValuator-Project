export default function AboutPage(){
  return (
    <div className="container">
      <header className="site-header">
        <div className="brand">
          <h1>About RecruiTech</h1>
          <div className="tag muted">Where Recruitment Meets Technology</div>
        </div>
      </header>

      <main>
        <div className="card">
          <p className="lead muted">RecruiTech combines AI-driven resume parsing with clear, professional job circular generation to speed up hiring.</p>
        </div>

        <section style={{marginTop:20}}>
          <h2>Meet the team</h2>
          <div className="team-grid">
            <div className="team-member">
              <div className="avatar" />
              <div className="member-name">Demo Name</div>
              <div className="member-role muted">Product & Founder</div>
            </div>
            <div className="team-member">
              <div className="avatar" />
              <div className="member-name">Demo Name</div>
              <div className="member-role muted">Engineering Lead</div>
            </div>
            <div className="team-member">
              <div className="avatar" />
              <div className="member-name">Demo Name</div>
              <div className="member-role muted">Design & UX</div>
            </div>
            <div className="team-member">
              <div className="avatar" />
              <div className="member-name">Demo Name</div>
              <div className="member-role muted">Data Scientist</div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
