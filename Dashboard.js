'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

const fmtSize = b => (b > 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');

export default function Dashboard({ user }) {
  const [people, setPeople] = useState([]);
  const [docs, setDocs] = useState([]);
  const [thumbs, setThumbs] = useState({});
  const [active, setActive] = useState(null);
  const [newName, setNewName] = useState('');
  const [editId, setEditId] = useState(null);
  const [editText, setEditText] = useState('');
  const [sel, setSel] = useState(new Set());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const timer = useRef(null);
  const held = useRef(false);

  const toast = t => { setMsg(t); setTimeout(() => setMsg(''), 2500); };

  async function load() {
    const [{ data: p }, { data: d }] = await Promise.all([
      supabase.from('people').select('*').order('created_at'),
      supabase.from('documents').select('*').order('created_at', { ascending: false }),
    ]);
    setPeople(p || []);
    setDocs(d || []);
    setActive(a => a ?? p?.[0]?.id ?? null);
    if (d?.length) {
      const { data: signed } = await supabase.storage.from('vault').createSignedUrls(d.map(x => x.file_path), 3600);
      const map = {};
      d.forEach((x, i) => { map[x.id] = signed?.[i]?.signedUrl; });
      setThumbs(map);
    }
  }

  useEffect(() => { load(); }, []);

  async function addPerson(e) {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    const { data, error } = await supabase.from('people').insert({ name, user_id: user.id }).select().single();
    if (error) return toast(error.message);
    setNewName('');
    setActive(data.id);
    load();
  }

  async function upload(files) {
    if (!active || !files?.length) return;
    setBusy(true);
    for (const f of Array.from(files)) {
      const ext = f.name.includes('.') ? f.name.slice(f.name.lastIndexOf('.')).toLowerCase() : '';
      const path = `${user.id}/${active}/${crypto.randomUUID()}${ext}`;
      const { error: upErr } = await supabase.storage.from('vault').upload(path, f, { contentType: f.type });
      if (upErr) { toast(upErr.message); continue; }
      const { error: dbErr } = await supabase.from('documents').insert({
        user_id: user.id, person_id: active, label: f.name.replace(/\.[^.]+$/, ''),
        file_name: f.name, file_path: path, mime: f.type, size: f.size,
      });
      if (dbErr) toast(dbErr.message);
    }
    setBusy(false);
    load();
  }

  async function saveName(id) {
    const label = editText.trim();
    if (label) await supabase.from('documents').update({ label }).eq('id', id);
    setEditId(null);
    load();
  }

  function toggleSel(id) {
    setSel(s => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }

  // Long press (0.5s) selects a document. While anything is selected, a tap toggles selection instead of opening.
  function startPress(id) {
    held.current = false;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { held.current = true; setSel(s => new Set(s).add(id)); }, 500);
  }
  function endPress() { clearTimeout(timer.current); }

  function guard(e, id) {
    if (held.current) { held.current = false; e.preventDefault(); return; }
    if (sel.size) { e.preventDefault(); toggleSel(id); }
  }

  async function deleteSelected() {
    const ids = [...sel];
    const rows = docs.filter(d => ids.includes(d.id));
    if (!rows.length) return;
    await supabase.storage.from('vault').remove(rows.map(d => d.file_path));
    await supabase.from('documents').delete().in('id', ids);
    setSel(new Set());
    toast(`${rows.length} deleted`);
    load();
  }

  const personDocs = docs.filter(d => d.person_id === active);
  const activePerson = people.find(p => p.id === active);

  return (
    <div className="wrap">
      <div className="hero">
        <div><h1>My Documents</h1><p>Organised by person</p></div>
        <button type="button" className="ghost" onClick={() => supabase.auth.signOut()}>Log out</button>
      </div>

      <form className="card row" onSubmit={addPerson}>
        <label>Add a person
          <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Full name" />
        </label>
        <button type="submit">Add</button>
      </form>

      <div className="chips">
        {people.map(p => (
          <button type="button" key={p.id} className={`chip ${p.id === active ? 'on' : ''}`} onClick={() => { setActive(p.id); setSel(new Set()); }}>
            {p.name}
          </button>
        ))}
      </div>
      {!people.length && <p className="muted">No people yet. Add the first one above.</p>}

      {activePerson && (
        <section className="card">
          <h2>{activePerson.name}</h2>
          {sel.size > 0 && (
            <div className="bar">
              <span>{sel.size} selected</span>
              <div>
                <button type="button" className="ghost" onClick={() => setSel(new Set())}>Cancel</button>
                <button type="button" className="rm-btn" onClick={deleteSelected}>Delete</button>
              </div>
            </div>
          )}
          <label className="drop" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); upload(e.dataTransfer.files); }}>
            {busy ? 'Uploading…' : 'Drop files here or tap to choose (PDF / photos)'}
            <input type="file" multiple accept="image/*,application/pdf" hidden onChange={e => upload(e.target.files)} />
          </label>

          <ul className="docs">
            {!personDocs.length && <li className="empty">No documents yet. Upload one above.</li>}
            {personDocs.map(d => (
              <li className={`doc ${sel.has(d.id) ? 'sel' : ''}`} key={d.id}
                onPointerDown={() => startPress(d.id)} onPointerUp={endPress}
                onPointerLeave={endPress} onPointerMove={endPress}>
                <Link href={`/doc/${d.id}`} className="thumb" onClick={e => guard(e, d.id)}>
                  {d.mime?.startsWith('image/') && thumbs[d.id] ? <img src={thumbs[d.id]} alt="" /> : <div className="pdf">PDF</div>}
                </Link>
                <div className="info">
                  {editId === d.id ? (
                    <div className="edit">
                      <input value={editText} autoFocus onChange={e => setEditText(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && saveName(d.id)} />
                      <button type="button" className="icon" title="Save name" onClick={() => saveName(d.id)}>&#10003;</button>
                    </div>
                  ) : (
                    <Link href={`/doc/${d.id}`} className="name" onClick={e => guard(e, d.id)}>{d.label}</Link>
                  )}
                  <div className="meta">{d.file_name} · {fmtSize(d.size || 0)} · {new Date(d.created_at).toLocaleDateString('en-IN')}</div>
                </div>
                <div className="side">
                  <button type="button" className="ghost icon" title="Rename" onClick={() => { setEditId(d.id); setEditText(d.label); }}>&#9998;</button>
                  <span>Rename</span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {msg && <div className="toast">{msg}</div>}
    </div>
  );
}
