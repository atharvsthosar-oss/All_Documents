'use client';
import { useEffect, useState } from 'react';
import { supabase, emailFor } from '@/lib/supabase';
import Dashboard from '@/components/Dashboard';

export default function Home() {
  const [session, setSession] = useState(undefined);
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  async function submit(e) {
    e.preventDefault();
    setError('');
    const email = emailFor(username);
    const { error: err } = mode === 'register'
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });
    if (err) setError(err.message);
  }

  if (session === undefined) return <p className="center muted">Loading…</p>;
  if (session) return <Dashboard user={session.user} />;

  return (
    <div className="narrow">
      <div className="hero" style={{ display: 'block' }}>
        <h1>Document Vault</h1>
        <p>Your family's papers, safe in one place.</p>
      </div>
      <form className="card" onSubmit={submit}>
        <h2>{mode === 'register' ? 'Create your account' : 'Welcome back'}</h2>
        <label>Username
          <input value={username} onChange={e => setUsername(e.target.value)} required autoComplete="username" />
        </label>
        <label>Password (min 6 characters)
          <input type="password" minLength={6} value={password} onChange={e => setPassword(e.target.value)} required
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'} />
        </label>
        <div className="row2">
          <button type="submit">{mode === 'register' ? 'Register' : 'Log in'}</button>
          <button type="button" className="ghost" onClick={() => setMode(mode === 'register' ? 'login' : 'register')}>
            {mode === 'register' ? 'Log in' : 'Register'}
          </button>
        </div>
        {error && <p className="error">{error}</p>}
      </form>
    </div>
  );
}
