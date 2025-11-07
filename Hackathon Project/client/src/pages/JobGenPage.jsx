import { useState } from 'react';

export default function JobGenPage() {
  const [desc, setDesc] = useState('');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(null);
  const [data, setData] = useState(null);

  const API = import.meta.env.VITE_API_BASE || 'http://localhost:8080';

  const onSubmit = async (e) => {
    e.preventDefault();
    setErr(null); setData(null); setLoading(true);
    try {
      const resp = await fetch(`${API}/api/job-circular`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept':'application/json' },
        body: JSON.stringify({ description: desc })
      });
      const text = await resp.text();
      let json;
      try { json = JSON.parse(text); } catch { throw new Error(`Expected JSON, got: ${text.slice(0,120)}...`); }
      if (!resp.ok) throw new Error(json.error || 'Failed');
      setData(json);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  const copyAll = async () => {
    if (!data) return;
    const lines = [];
    lines.push(`# ${data.title || 'Job Title'}`);
    if (data.department) lines.push(`**Department:** ${data.department}`);
    if (data.employment_type) lines.push(`**Type:** ${data.employment_type}`);
    if (data.location) lines.push(`**Location:** ${data.location}`);
    if (data.summary) { lines.push('\n**Summary**'); lines.push(data.summary); }
    if (data.responsibilities?.length) {
      lines.push('\n**Responsibilities**'); data.responsibilities.forEach(r => lines.push(`- ${r}`));
    }
    if (data.must_have_requirements?.length) {
      lines.push('\n**Minimum Requirements**'); data.must_have_requirements.forEach(r => lines.push(`- ${r}`));
    }
    if (data.nice_to_have_requirements?.length) {
      lines.push('\n**Recommended**'); data.nice_to_have_requirements.forEach(r => lines.push(`- ${r}`));
    }
    if (data.min_qualifications?.length) {
      lines.push('\n**Minimum Qualifications**'); data.min_qualifications.forEach(r => lines.push(`- ${r}`));
    }
    if (data.preferred_qualifications?.length) {
      lines.push('\n**Preferred Qualifications**'); data.preferred_qualifications.forEach(r => lines.push(`- ${r}`));
    }
    if (data.benefits?.length) {
      lines.push('\n**Benefits**'); data.benefits.forEach(b => lines.push(`- ${b}`));
    }
    if (data.compensation) { lines.push('\n**Compensation**'); lines.push(data.compensation); }
    if (data.application_instructions) { lines.push('\n**How to Apply**'); lines.push(data.application_instructions); }
    if (data.equal_opportunity_statement) { lines.push('\n**Equal Opportunity**'); lines.push(data.equal_opportunity_statement); }
    await navigator.clipboard.writeText(lines.join('\n'));
    alert('Copied to clipboard');
  };

  return (
    <div className="container">
      <header className="site-header">
        <div className="brand">
          <h1>Job Circular Generator</h1>
          <div className="tag muted">Turn a short description into a professional job posting</div>
        </div>
      </header>

      <main>
        <div className="card">
          <form onSubmit={onSubmit} style={{marginBottom:8}}>
            <textarea
              placeholder="Describe the role: team, stack, responsibilities, skills, years exp, location, etc."
              value={desc}
              onChange={e => setDesc(e.target.value)}
              rows={8}
            />
            <div style={{height:12}} />
            <div className="controls">
              <button type="submit" className="btn" disabled={loading || desc.trim().length < 10}>
                {loading ? 'Generating…' : 'Generate Circular'}
              </button>
              <button type="button" className="btn secondary" onClick={() => setDesc('')}>Clear</button>
            </div>
          </form>
          {err && <p style={{color:'crimson'}}>{err}</p>}
        </div>

        {data && (
          <div className="card" style={{marginTop:16}}>
            <h3 style={{marginTop:0}}>{data.title}</h3>
            <p style={{opacity:.85}}>
              {data.department ? `Department: ${data.department} · ` : ''}
              {data.employment_type ? `${data.employment_type} · ` : ''}
              {data.location || ''}
            </p>
            {data.summary && <p>{data.summary}</p>}

            <RenderList title="Responsibilities" items={data.responsibilities}/>
            <RenderList title="Minimum Requirements" items={data.must_have_requirements}/>
            <RenderList title="Recommended" items={data.nice_to_have_requirements}/>
            <RenderList title="Minimum Qualifications" items={data.min_qualifications}/>
            <RenderList title="Preferred Qualifications" items={data.preferred_qualifications}/>
            <RenderList title="Benefits" items={data.benefits}/>

            {data.compensation && (<><h4>Compensation</h4><p>{data.compensation}</p></>)}
            {data.application_instructions && (<><h4>How to Apply</h4><p>{data.application_instructions}</p></>)}
            {data.equal_opportunity_statement && (<><h4>Equal Opportunity</h4><p>{data.equal_opportunity_statement}</p></>)}

            <div style={{marginTop:12}}>
              <button onClick={copyAll} className="btn">Copy as Markdown</button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function RenderList({ title, items }) {
  if (!items?.length) return null;
  return (
    <>
      <h4>{title}</h4>
      <ul>{items.map((x, i) => <li key={i}>{x}</li>)}</ul>
    </>
  );
}
