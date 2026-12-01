'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

// Only allow same-site relative paths after login (no open redirects)
const safeNext = n => (n && n.startsWith('/') && !n.startsWith('//') && !n.startsWith('/\\') ? n : '/');

export default function AuthForm({ mode }) {
  const isRegister = mode === 'register';
  const params = useSearchParams();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const username = String(f.get('username')).trim();
    const password = String(f.get('password'));
    if (isRegister && password !== f.get('confirm')) return setError('Konfirmasi password tidak sama');

    setBusy(true); setError('');
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Terjadi kesalahan');
      // Full reload so the layout (nav + username) renders for the new session
      window.location.assign(isRegister ? '/profile' : safeNext(params.get('next')));
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="auth-wrap">
      <div className="card auth-card">
        <h1>{isRegister ? 'Buat akun' : 'Masuk'}</h1>
        <p className="muted small">
          {isRegister ? 'Data makanan, latihan dan berat badanmu tersimpan terpisah per akun.' : 'Masuk untuk melanjutkan tracking.'}
        </p>
        <form className="form" onSubmit={submit}>
          <label>Username
            <input name="username" required autoFocus autoComplete="username" autoCapitalize="none" spellCheck={false}
              minLength={isRegister ? 3 : undefined} maxLength={32}
              pattern={isRegister ? '[a-zA-Z0-9_.]{3,32}' : undefined}
              title="3–32 karakter: huruf, angka, titik atau garis bawah" />
          </label>
          <label>Password
            <input name="password" type="password" required autoComplete={isRegister ? 'new-password' : 'current-password'}
              minLength={isRegister ? 8 : undefined} maxLength={200} />
          </label>
          {isRegister && (
            <label>Ulangi password
              <input name="confirm" type="password" required autoComplete="new-password" minLength={8} maxLength={200} />
            </label>
          )}
          {isRegister && <p className="hint muted small">Username 3–32 karakter (huruf, angka, titik, garis bawah). Password minimal 8 karakter.</p>}
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="btn primary" disabled={busy}>
            {busy ? 'Memproses…' : isRegister ? 'Daftar' : 'Masuk'}
          </button>
        </form>
        <p className="muted small auth-switch">
          {isRegister
            ? <>Sudah punya akun? <Link className="link" href="/login">Masuk</Link></>
            : <>Belum punya akun? <Link className="link" href="/register">Daftar</Link></>}
        </p>
      </div>
    </div>
  );
}
