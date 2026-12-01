'use client';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api, toast, fmtDate } from '@/lib/client';
import { Del, Modal, ModalActions } from '@/components/ui';
import { useUser } from '@/components/UserContext';
import DataTable from '@/components/DataTable';
import FoodsView from '@/components/FoodsView';

const TABS = {
  users: ['Pengguna', 'Daftar akun yang terdaftar. Admin bisa mengganti password dan menghapus pengguna non-admin.'],
  presets: ['Master preset', 'Kelola preset makanan bersama. Hanya admin yang bisa menghapus preset.'],
};

function Admin() {
  const params = useSearchParams();
  const router = useRouter();
  const tab = TABS[params.get('tab')] ? params.get('tab') : 'users';

  return (
    <section>
      <div className="view-head">
        <div>
          <h1>Admin</h1>
          <p className="muted">{TABS[tab][1]}</p>
        </div>
        <div className="segmented" role="tablist">
          {Object.entries(TABS).map(([k, [label]]) => (
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'active' : ''}
              onClick={() => router.replace(`/admin?tab=${k}`, { scroll: false })}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {tab === 'users' ? <UsersView /> : <FoodsView focusNew={params.has('new')} />}
    </section>
  );
}

export default function AdminView() {
  return <Suspense fallback={<p className="muted">Memuat…</p>}><Admin /></Suspense>;
}

// "2026-12-01 03:04:05" (UTC, from SQLite) → local date
const fmtCreated = s => (s ? new Date(s.replace(' ', 'T') + 'Z').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '–');

function UsersView() {
  const me = useUser();
  const [users, setUsers] = useState(null);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null); // user whose password is being changed
  const [deleting, setDeleting] = useState(null); // user being deleted

  const load = useCallback(() => api('/admin/users').then(setUsers), []);
  useEffect(() => { load(); }, [load]);

  if (!users) return <p className="muted">Memuat…</p>;

  const q = query.trim().toLowerCase();
  const list = users.filter(u => !q || u.username.toLowerCase().includes(q));

  const columns = [
    {
      key: 'username', label: 'Username', value: u => u.username.toLowerCase(),
      render: u => (
        <div className="food-name">
          <div className="title">
            @{u.username}
            {u.role === 'admin' && <span className="tag role-admin">admin</span>}
            {u.id === me?.id && <span className="tag">kamu</span>}
          </div>
          <div className="meta">Terdaftar {fmtCreated(u.created_at)}</div>
        </div>
      ),
    },
    { key: 'meals', label: 'Meal', align: 'right', className: 'hide-sm', value: u => u.meals },
    { key: 'log_days', label: 'Hari tercatat', align: 'right', className: 'hide-sm', value: u => u.log_days },
    {
      key: 'last_log', label: 'Terakhir mencatat', className: 'hide-sm', value: u => u.last_log || '',
      render: u => (u.last_log ? fmtDate(u.last_log, { day: 'numeric', month: 'short', year: 'numeric' }) : <span className="muted">belum pernah</span>),
    },
    {
      key: 'sessions', label: 'Status', value: u => u.sessions,
      render: u => (u.sessions
        ? <span className="tag status-on">{u.sessions} sesi aktif</span>
        : <span className="muted small">tidak login</span>),
    },
    {
      key: 'actions', label: '', align: 'right', width: '1%',
      render: u => (
        <span className="row-actions">
          <button className="btn sm" onClick={() => setEditing(u)}>Ubah password</button>
          {u.role !== 'admin' && <Del title={`Hapus @${u.username}`} onClick={() => setDeleting(u)} />}
        </span>
      ),
    },
  ];

  return (
    <>
      <div className="card">
        <div className="card-head">
          <h2>Pengguna <span className="muted small">({list.length}{list.length !== users.length ? ` dari ${users.length}` : ''})</span></h2>
        </div>
        <div className="dt-toolbar">
          <input type="search" placeholder="Cari username…" value={query} onChange={e => setQuery(e.target.value)} />
        </div>
        <DataTable rows={list} columns={columns} initialSort={{ key: 'username', dir: 'asc' }} resetKey={q}
          empty={q ? 'Tidak ada username yang cocok.' : 'Belum ada pengguna.'} />
        <p className="hint muted small">Admin tidak bisa melihat password (tersimpan terenkripsi), hanya menggantinya.</p>
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title="Ubah password" subtitle={editing && `@${editing.username}`} size="sm">
        {editing && (
          <PasswordForm user={editing} self={editing.id === me?.id}
            onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
        )}
      </Modal>

      <Modal open={!!deleting} onClose={() => setDeleting(null)} title="Hapus pengguna" subtitle={deleting && `@${deleting.username}`} size="sm">
        {deleting && (
          <DeleteUserForm user={deleting} onCancel={() => setDeleting(null)}
            onDeleted={() => { setDeleting(null); load(); }} />
        )}
      </Modal>
    </>
  );
}

function DeleteUserForm({ user, onCancel, onDeleted }) {
  const [typed, setTyped] = useState('');
  const match = typed.trim().toLowerCase() === user.username.toLowerCase();

  async function submit(e) {
    e.preventDefault();
    if (!match) return;
    await api(`/admin/users/${user.id}`, { method: 'DELETE' });
    toast(`@${user.username} dihapus`);
    onDeleted();
  }

  return (
    <form className="form" onSubmit={submit}>
      <p className="notice warn">
        Akun <b>@{user.username}</b> dan semua datanya dihapus <b>permanen</b>: profil, {user.meals} meal,
        catatan makanan ({user.log_days} hari), latihan, rencana latihan dan riwayat berat badan.
        Master preset yang pernah dia tambahkan tetap ada.
      </p>
      <label>Ketik <b>{user.username}</b> untuk konfirmasi
        <input value={typed} onChange={e => setTyped(e.target.value)} autoFocus autoComplete="off" spellCheck={false} />
      </label>
      <ModalActions onCancel={onCancel} submitLabel="Hapus permanen" danger disabled={!match} />
    </form>
  );
}

function PasswordForm({ user, self, onCancel, onSaved }) {
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (f.get('password') !== f.get('confirm')) return setError('Konfirmasi password tidak sama');
    setError('');
    await api(`/admin/users/${user.id}/password`, { method: 'PUT', body: { password: f.get('password') } });
    toast(`Password @${user.username} diganti`);
    onSaved();
  }

  return (
    <form className="form" onSubmit={submit}>
      {/* Hidden username helps password managers attach the new password to the right account */}
      <input type="text" name="username" autoComplete="username" value={user.username} readOnly hidden />
      <label>Password baru
        <input name="password" type="password" required minLength={8} maxLength={200} autoComplete="new-password" autoFocus />
      </label>
      <label>Ulangi password baru
        <input name="confirm" type="password" required minLength={8} maxLength={200} autoComplete="new-password" />
      </label>
      {error && <p className="auth-error" role="alert">{error}</p>}
      <p className="hint muted small">
        Minimal 8 karakter. {self
          ? 'Sesi kamu di perangkat lain akan di-logout; sesi di browser ini tetap aktif.'
          : `@${user.username} akan di-logout dari semua perangkat dan harus login dengan password baru.`}
      </p>
      <ModalActions onCancel={onCancel} submitLabel="Simpan password" />
    </form>
  );
}
