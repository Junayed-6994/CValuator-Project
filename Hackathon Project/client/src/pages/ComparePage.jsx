import { useState } from 'react';
import { Link } from 'react-router-dom';

export default function ComparePage(){
  const [file, setFile] = useState(null);
  const [desc, setDesc] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [err, setErr] = useState(null);

  const onUpload = async (e) => {
    e.preventDefault();
    if (!file && !desc.trim()) return setErr('Provide a CV file or job description');
    setLoading(true); setErr(null); setResult(null);
    try {
      let parsed = null;
      if (file) {
        const form = new FormData();
        form.append('file', file);
        const resp = await fetch((import.meta.env.VITE_API_BASE||'http://localhost:8080') + '/api/parse', { method: 'POST', body: form });
        parsed = await resp.json();
        if (!resp.ok) throw new Error(parsed.error || 'Parsing failed');
      }

      if (!desc.trim()) {
        setErr('Please provide a job description to compare against');
        setLoading(false);
        return;
      }

      // call compare endpoint
      const compareResp = await fetch((import.meta.env.VITE_API_BASE||'http://localhost:8080') + '/api/compare', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resume: parsed ?? {}, description: desc })
      });
      const json = await compareResp.json();
      if (!compareResp.ok) throw new Error(json.error || 'Compare failed');
      setResult(json);
    } catch (e) {
      setErr(e.message || String(e));
    } finally { setLoading(false); }
  };

  return (
    <div className="container">
      <header className="site-header">
        <div className="brand"><h1>Compare your CV</h1><div className="tag muted">Let's see if you're ready for the job.</div></div>
        <nav className="nav"><Link to="/">Home</Link></nav>
      </header>

      <main style={{marginTop:18}}>
        <div className="card">
          <label className="muted">Upload CV (PDF)</label>
          <input id="cmpFile" type="file" accept="application/pdf" style={{display:'none'}} onChange={e=>setFile(e.target.files?.[0])} />
          <div style={{display:'flex',alignItems:'center',gap:12,marginTop:8}}>
            <label htmlFor="cmpFile" className="btn secondary">{file ? 'Change file' : 'Choose file'}</label>
            <div className="muted">{file ? file.name : 'No file chosen'}</div>
          </div>

          <div style={{height:12}} />
          <label className="muted">Job description</label>
          <textarea value={desc} onChange={e=>setDesc(e.target.value)} placeholder="Paste or write the job description here" />

          <div style={{height:12}} />
          <div className="controls">
            <button className="btn" onClick={onUpload} disabled={loading}>{loading? 'Checking…' : 'Compare'}</button>
            <button type="button" className="btn secondary" onClick={()=>{ setFile(null); setDesc(''); setResult(null); setErr(null); }}>Clear</button>
          </div>

          {err && <p style={{color:'crimson'}}>{err}</p>}
        </div>

        {result && (
          <div className="card" style={{marginTop:16}}>
            <h3>Match: {result.percentage}%</h3>
            <p className="muted">{result.explanation}</p>
            <div style={{marginTop:12}}>
              <strong>Matched skills:</strong> {(result.matched_skills||[]).join(', ')}
            </div>
            <div style={{marginTop:8}}>
              <strong>Missing skills:</strong> {(result.missing_skills||[]).join(', ')}
            </div>
            <div style={{marginTop:8}}>
              <strong>Top recommended skills to reach 100%:</strong> {(result.recommended_skills||[]).join(', ')}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
