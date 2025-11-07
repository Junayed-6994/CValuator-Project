import { useState } from 'react';

export default function App() {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!file) return;
    setLoading(true); setErr(null); setData(null);
    const form = new FormData();
    form.append('file', file);
    try {
      const resp = await fetch('http://localhost:8080/api/parse', {
        method: 'POST',
        body: form
      });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || 'Failed');
      setData(json);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{maxWidth: 800, margin: '2rem auto', fontFamily: 'sans-serif'}}>
      <h2>CV Parser (Gemini)</h2>
      <form onSubmit={onSubmit}>
        <input type="file" accept="application/pdf" onChange={e => setFile(e.target.files?.[0])}/>
        <button disabled={!file || loading} type="submit">{loading ? 'Parsing…' : 'Upload & Parse'}</button>
      </form>

      {err && <p style={{color: 'crimson'}}>{err}</p>}
      {data && (
        <>
          <h3>Contact</h3>
          <pre>{JSON.stringify(data.contact, null, 2)}</pre>

          <h3>Experience</h3>
          <pre>{JSON.stringify(data.experience, null, 2)}</pre>

          <h3>Skills</h3>
          <pre>{JSON.stringify(data.skills, null, 2)}</pre>

          <h3>Education</h3>
          <pre>{JSON.stringify(data.education, null, 2)}</pre>

          {data.projects?.length ? (<>
            <h3>Projects</h3>
            <pre>{JSON.stringify(data.projects, null, 2)}</pre>
          </>) : null}
        </>
      )}
    </div>
  );
}
