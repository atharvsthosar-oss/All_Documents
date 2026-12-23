'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

export default function DocPage() {
  const { id } = useParams();
  const [doc, setDoc] = useState(null);
  const [url, setUrl] = useState('');
  const [msg, setMsg] = useState('Loading…');

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('documents').select('*').eq('id', id).single();
      if (!data) return setMsg('Not found. Log in on the home page first.');
      setDoc(data);
      const { data: s } = await supabase.storage.from('vault').createSignedUrl(data.file_path, 3600);
      setUrl(s?.signedUrl || '');
    })();
  }, [id]);

  async function fileBlob() {
    const res = await fetch(url);
    return res.blob();
  }

  async function download() {
    const blob = await fileBlob();
    const ext = doc.file_name.includes('.') ? doc.file_name.slice(doc.file_name.lastIndexOf('.')) : '';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = doc.label.endsWith(ext) ? doc.label : doc.label + ext;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function share() {
    const blob = await fileBlob();
    const file = new File([blob], doc.file_name, { type: doc.mime || blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: doc.label }); } catch (e) { /* cancelled */ }
    } else {
      await navigator.clipboard.writeText(url);
      setMsg('Link copied. It works for one hour.');
    }
  }

  if (!doc) return <p className="center muted">{msg}</p>;

  return (
    <div className="wrap">
      <Link href="/" className="btn ghost">&larr; Back</Link>
      <div className="card view">
        <h2>{doc.label}</h2>
        <div className="meta">{doc.file_name} · {new Date(doc.created_at).toLocaleDateString('en-IN')}</div>
        {url && (doc.mime?.startsWith('image/')
          ? <img src={url} alt={doc.label} />
          : <iframe src={url} title={doc.label} />)}
        <div className="acts">
          <button type="button" onClick={download}>Download</button>
          <button type="button" className="ghost" onClick={share}>Share</button>
        </div>
        {msg && doc && <p className="muted">{msg}</p>}
      </div>
    </div>
  );
}
