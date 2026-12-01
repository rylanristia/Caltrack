'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { api, toast, formData, r, r1, bmiCategory, healthyRange } from '@/lib/client';
import { Macros, Modal, ModalActions } from '@/components/ui';

const ACTIVITY = [
  ['1.2', 'Sedentari', 'jarang olahraga'],
  ['1.375', 'Ringan', '1–3x/minggu'],
  ['1.55', 'Sedang', '3–5x/minggu'],
  ['1.725', 'Berat', '6–7x/minggu'],
  ['1.9', 'Sangat berat', 'atlet / kerja fisik'],
];
const GOALS = {
  cut: ['Turun berat', 'defisit 500 kkal'],
  maintain: ['Pertahankan', 'sesuai TDEE'],
  bulk: ['Naik massa otot', 'surplus 300 kkal'],
};

export default function Profile() {
  const [profile, setProfile] = useState(null);
  const [targets, setTargets] = useState(null);
  const [complete, setComplete] = useState(true);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    api('/profile').then(d => { setProfile(d.profile); setTargets(d.targets); setComplete(d.complete); });
  }, []);

  if (!profile) return <p className="muted">Memuat…</p>;

  // New account: fill in the profile before anything else.
  // Full reload afterwards so the layout (nav, page gate) picks up the completed profile.
  if (!complete) {
    return (
      <section className="setup-wrap">
        <div className="card setup-card">
          <h1>Lengkapi profil dulu</h1>
          <p className="muted">
            Data ini dipakai untuk menghitung kebutuhan kalori, target makro dan BMI kamu.
            Semua bisa diubah lagi nanti di halaman Profil.
          </p>
          <ProfileForm profile={profile} setup onSaved={() => window.location.assign('/')} />
        </div>
      </section>
    );
  }
  const t = targets;
  const act = ACTIVITY.find(a => +a[0] === +profile.activity) ?? ACTIVITY[1];

  return (
    <section>
      <div className="view-head">
        <h1>Profil & Target</h1>
        <button className="btn primary" onClick={() => setEditing(true)}>Edit profil</button>
      </div>
      <div className="grid-2">
        <div className="card">
          <div className="card-head"><h2>Data diri</h2></div>
          <div className="kv">
            <span className="k">Nama</span><span className="v">{profile.name || '—'}</span>
            <span className="k">Jenis kelamin</span><span className="v">{profile.sex === 'female' ? 'Perempuan' : 'Laki-laki'}</span>
            <span className="k">Usia</span><span className="v">{profile.age} tahun</span>
            <span className="k">Tinggi badan</span><span className="v">{r1(profile.height_cm)} cm</span>
            <span className="k">Berat awal → target</span><span className="v">{r1(profile.start_weight)} → {r1(profile.target_weight)} kg</span>
            <span className="k">Berat saat ini</span><span className="v">{r1(t.weight)} kg</span>
            <span className="k">Aktivitas</span><span className="v">{act[1]} <span className="muted small">({act[2]})</span></span>
            <span className="k">Tujuan</span><span className="v">{GOALS[profile.goal][0]} <span className="muted small">({GOALS[profile.goal][1]})</span></span>
          </div>
          <p className="muted small">Berat saat ini diambil dari catatan terbaru di menu Progres.</p>
        </div>

        <div className="card">
          <div className="card-head"><h2>Target harian</h2></div>
          <div className="kv">
            <span className="k">
              Target kalori harian
              {t.custom && <><br /><span className="small">Kustom · <Link href="/calculator" className="link">ubah di Hitung</Link></span></>}
            </span>
            <span className="v big">{r(t.calories)} kkal</span>
            <span className="k">BMR (metabolisme basal)</span><span className="v">{r(t.bmr)} kkal</span>
            <span className="k">TDEE (total harian)</span><span className="v">{r(t.tdee)} kkal</span>
            <span className="k">BMI <span className="small">(standar Asia-Pasifik)</span></span>
            <span className={`v ${bmiCategory(t.bmi).cls}`}>{r1(t.bmi)} · {bmiCategory(t.bmi).label}</span>
            <span className="k">
              Target air minum
              {t.waterCustom && <><br /><span className="small">Kustom</span></>}
            </span>
            <span className="v">{(t.water / 1000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} L</span>
            <span className="k">Berat badan sehat</span>
            <span className="v">{healthyRange(profile.height_cm).map(r1).join(' – ')} kg</span>
          </div>
          <Macros p={t.protein} c={t.carbs} f={t.fat} t={t} />
          <p className="muted small">
            Dihitung dengan rumus Mifflin-St Jeor memakai berat terbaru dari menu Progres. Ini estimasi;
            sesuaikan bila berat tidak berubah setelah 2–3 minggu.
          </p>
        </div>
      </div>

      <Modal open={editing} onClose={() => setEditing(false)} title="Edit profil">
        {editing && (
          <ProfileForm profile={profile} onCancel={() => setEditing(false)}
            onSaved={d => { setProfile(d.profile); setTargets(d.targets); setEditing(false); }} />
        )}
      </Modal>
    </section>
  );
}

function ProfileForm({ profile, setup = false, onCancel, onSaved }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.name.focus(); }, []);

  async function submit(e) {
    e.preventDefault();
    const d = await api('/profile', { method: 'PUT', body: formData(e.currentTarget) });
    toast(setup ? 'Profil lengkap, selamat mulai!' : 'Profil disimpan');
    onSaved(d);
  }

  return (
    <form ref={ref} className="form" onSubmit={submit}>
      <label>Nama <span className="muted small">(opsional)</span><input name="name" defaultValue={profile.name ?? ''} maxLength={60} /></label>
      <div className="row">
        <label>Jenis kelamin
          <select name="sex" required defaultValue={profile.sex ?? ''}>
            <option value="" disabled>Pilih…</option>
            <option value="male">Laki-laki</option>
            <option value="female">Perempuan</option>
          </select>
        </label>
        <label>Usia<input name="age" type="number" required min="10" max="100" step="1" defaultValue={profile.age ?? ''} placeholder="tahun" /></label>
        <label>Tinggi (cm)<input name="height_cm" type="number" required min="100" max="250" step="0.1" defaultValue={profile.height_cm ?? ''} placeholder="cm" /></label>
      </div>
      <div className="row">
        <label>Berat sekarang / awal (kg)<input name="start_weight" type="number" required min="25" max="350" step="0.1" defaultValue={profile.start_weight ?? ''} placeholder="kg" /></label>
        <label>Berat target (kg)<input name="target_weight" type="number" required min="25" max="350" step="0.1" defaultValue={profile.target_weight ?? ''} placeholder="kg" /></label>
      </div>
      <label>Tingkat aktivitas
        <select name="activity" required defaultValue={profile.activity == null ? '' : String(profile.activity)}>
          <option value="" disabled>Pilih…</option>
          {ACTIVITY.map(([v, l, d]) => <option key={v} value={v}>{l} ({d})</option>)}
        </select>
      </label>
      <label>Tujuan
        <select name="goal" required defaultValue={profile.goal ?? ''}>
          <option value="" disabled>Pilih…</option>
          {Object.entries(GOALS).map(([k, [l, d]]) => <option key={k} value={k}>{l} ({d})</option>)}
        </select>
      </label>
      <label>Target air minum (ml/hari) <span className="muted small">(opsional)</span>
        <input name="water_target_ml" type="number" min="500" max="8000" step="50" defaultValue={profile.water_target_ml ?? ''}
          placeholder="kosongkan = otomatis (35 ml × berat)" />
      </label>
      {setup
        ? <button className="btn primary setup-submit">Simpan & mulai</button>
        : <ModalActions onCancel={onCancel} submitLabel="Simpan profil" />}
    </form>
  );
}
