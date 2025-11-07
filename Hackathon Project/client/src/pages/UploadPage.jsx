import { useState } from 'react';
import { useNavigate ,Link} from 'react-router-dom';

export default function UploadPage() {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(null);
  const navigate = useNavigate();

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!file) return;
    setLoading(true); setErr(null);
    const form = new FormData();
    form.append('file', file);
    try {
      const resp = await fetch('http://localhost:8080/api/parse', {
        method: 'POST',
        body: form
      });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || 'Failed');
      // Redirect to the candidate page with the created contactId
      if (json.contactId) {
        navigate(`/candidate/${json.contactId}`);
      } else {
        throw new Error('Missing contactId in response');
      }
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container">
      <header className="site-header">
        <div className="brand">
          <h1>CV Parser</h1>
          <div className="tag muted">Upload PDF resumes and extract structured data</div>
        </div>
      </header>

      <main>
        <div className="card">
          <form onSubmit={onSubmit}>
            <label className="muted">Select a PDF resume</label>

            {/* hidden native file input, visually replaced by styled label */}
            <input id="fileInput" type="file" accept="application/pdf" onChange={e => setFile(e.target.files?.[0])} style={{display:'none'}} />

            <div style={{display:'flex',alignItems:'center',gap:12,marginTop:8}}>
              <label htmlFor="fileInput" className="btn secondary" style={{padding:'0.6rem 0.9rem'}}>
                {file ? 'Change file' : 'Choose file'}
              </label>
              <div className="muted" style={{fontSize:'.98rem'}}>{file ? file.name : 'No file chosen'}</div>
            </div>

            <div style={{height:12}} />
            <div className="controls">
              <button className="btn" disabled={!file || loading} type="submit">{loading ? 'Parsing…' : 'Upload & Parse'}</button>
              <button type="button" className="btn secondary" onClick={() => { setFile(null); setErr(null); }}>Clear</button>
            </div>
          </form>
          {err && <p style={{color:'crimson', marginTop:12}}>{err}</p>}
        </div>
      </main>
    </div>
  );
}
