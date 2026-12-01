'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, toast, today, fmtDate, r, r1, signed } from '@/lib/client';

const ACTIVITY = [
  [1.2, 'Sedentari', 'Kerja duduk, jarang olahraga'],
  [1.375, 'Ringan', 'Olahraga 1–3x/minggu'],
  [1.55, 'Sedang', 'Olahraga 3–5x/minggu'],
  [1.725, 'Berat', 'Olahraga 6–7x/minggu'],
  [1.9, 'Sangat berat', 'Atlet / kerja fisik berat'],
];

const FORMULAS = {
  mifflin: 'Mifflin-St Jeor',
  harris: 'Harris-Benedict (revisi)',
  katch: 'Katch-McArdle (butuh % lemak)',
};

const GOALS = [
  ['Turun agresif', -1000, 'cut'],
  ['Turun berat', -500, 'cut'],
  ['Turun ringan', -250, 'cut'],
  ['Pertahankan', 0, 'maintain'],
  ['Naik ringan (lean bulk)', 250, 'bulk'],
  ['Naik berat', 500, 'bulk'],
];

const KCAL_PER_KG = 7700;
const n = v => (v === '' || isNaN(+v) ? 0 : +v);

function calcBMR({ formula, sex, age, height, weight, bodyFat }) {
  const w = n(weight), h = n(height), a = n(age);
  if (formula === 'katch' && n(bodyFat) > 0) return 370 + 21.6 * w * (1 - n(bodyFat) / 100);
  if (formula === 'harris') {
    return sex === 'female'
      ? 447.593 + 9.247 * w + 3.098 * h - 4.33 * a
      : 88.362 + 13.397 * w + 4.799 * h - 5.677 * a;
  }
  return 10 * w + 6.25 * h - 5 * a + (sex === 'female' ? -161 : 5);
}

function macrosFor(kcal, weight, goal) {
  const protein = Math.round(n(weight) * (goal === 'cut' ? 2.0 : 1.8));
  const fat = Math.round((kcal * 0.25) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { protein, fat, carbs };
}

export default function NeedsCalc() {
  const [profile, setProfile] = useState(null);
  const [current, setCurrent] = useState(null); // current targets from profile
  const [actual, setActual] = useState(null);
  const [days, setDays] = useState(28);
  const [v, setV] = useState(null);
  const [sel, setSel] = useState(1);

  useEffect(() => {
    api('/profile').then(d => {
      setProfile(d.profile); setCurrent(d.targets);
      const p = d.profile;
      setV({ formula: 'mifflin', sex: p.sex, age: p.age, height: p.height_cm, weight: d.targets.weight, bodyFat: '', activity: p.activity });
      setSel(Math.max(0, GOALS.findIndex(g => g[2] === p.goal && (p.goal !== 'cut' || g[1] === -500))));
    });
  }, []);

  useEffect(() => {
    api(`/tdee?end=${today()}&days=${days}`).then(setActual);
  }, [days]);

  if (!v) return <p className="muted">Memuat…</p>;
  const set = k => e => setV(s => ({ ...s, [k]: e.target.value }));

  const needsBF = v.formula === 'katch' && !(n(v.bodyFat) > 0);
  const bmr = calcBMR(v);
  const tdee = bmr * n(v.activity);
  const minSafe = v.sex === 'female' ? 1200 : 1500;
  const rows = GOALS.map(([label, delta, goal]) => {
    const kcal = Math.round(tdee + delta);
    return { label, delta, goal, kcal, weekly: (delta * 7) / KCAL_PER_KG, low: kcal < bmr || kcal < minSafe };
  });
  const chosen = rows[sel];
  const m = macrosFor(chosen.kcal, v.weight, chosen.goal);

  async function applyTarget(kcal, goal) {
    const d = await api('/profile', { method: 'PUT', body: { calorie_target: Math.round(kcal), goal } });
    setProfile(d.profile); setCurrent(d.targets);
    toast(`Target harian diset ke ${r(kcal)} kkal`);
  }
  async function resetTarget() {
    const d = await api('/profile', { method: 'PUT', body: { calorie_target: null } });
    setProfile(d.profile); setCurrent(d.targets);
    toast('Target kembali otomatis');
  }

  // Recommendation from actual TDEE, using the profile goal's default adjustment
  const goalAdj = { cut: -500, maintain: 0, bulk: 300 }[profile.goal] ?? 0;
  const goalName = { cut: 'turun berat', maintain: 'pertahankan', bulk: 'naik massa' }[profile.goal];

  return (
    <>
      <div className="card current-target">
        <div>
          <div className="muted small">Target kalori harian saat ini</div>
          <div className="calc-big"><span>{r(current.calories)}</span> kkal</div>
        </div>
        <div className="muted small">
          {current.custom
            ? <>Target kustom · <button className="linkbtn" onClick={resetTarget}>kembalikan ke otomatis ({r(Math.max(1200, current.tdee + goalAdj))} kkal)</button></>
            : <>Otomatis dari <Link href="/profile" className="link">profil</Link> (TDEE {r(current.tdee)} {goalAdj ? signed(goalAdj, r) : ''})</>}
        </div>
      </div>

      <div className="grid-2">
        {/* ---------- Formula estimate ---------- */}
        <div className="card">
          <div className="card-head"><h2>Estimasi dengan rumus</h2></div>
          <div className="form">
            <label>Rumus
              <select value={v.formula} onChange={set('formula')}>
                {Object.entries(FORMULAS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </label>
            <div className="row">
              <label>Jenis kelamin
                <select value={v.sex} onChange={set('sex')}>
                  <option value="male">Laki-laki</option>
                  <option value="female">Perempuan</option>
                </select>
              </label>
              <label>Usia<input type="number" min="10" max="100" value={v.age} onChange={set('age')} /></label>
            </div>
            <div className="row">
              <label>Tinggi (cm)<input type="number" step="0.1" value={v.height} onChange={set('height')} /></label>
              <label>Berat (kg)<input type="number" step="0.1" value={v.weight} onChange={set('weight')} /></label>
              <label>Lemak tubuh (%)<input type="number" step="0.1" min="3" max="60" value={v.bodyFat} onChange={set('bodyFat')} placeholder="opsional" /></label>
            </div>
            <label>Tingkat aktivitas
              <select value={v.activity} onChange={set('activity')}>
                {ACTIVITY.map(([x, l, d]) => <option key={x} value={x}>{l} — {d} (×{x})</option>)}
              </select>
            </label>
          </div>

          {needsBF ? (
            <p className="notice">Isi persentase lemak tubuh untuk memakai rumus Katch-McArdle.</p>
          ) : (
            <>
              <div className="calc-result two">
                <div><div className="muted small">BMR (istirahat total)</div><div className="calc-big"><span>{r(bmr)}</span> kkal</div></div>
                <div><div className="muted small">TDEE (kebutuhan harian)</div><div className="calc-big"><span>{r(tdee)}</span> kkal</div></div>
              </div>

              <table className="goal-table">
                <thead><tr><th>Tujuan</th><th>Kalori/hari</th><th>Perubahan/minggu</th></tr></thead>
                <tbody>
                  {rows.map((row, i) => (
                    <tr key={row.label} className={`${i === sel ? 'sel' : ''} ${row.low ? 'low' : ''}`} onClick={() => setSel(i)}>
                      <td><span className="radio" />{row.label}</td>
                      <td className="num"><b>{r(row.kcal)}</b> {row.delta !== 0 && <span className="muted">({signed(row.delta, r)})</span>}</td>
                      <td className="num">{row.weekly === 0 ? '—' : `${signed(row.weekly, r1)} kg`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {chosen.low && (
                <p className="notice warn">
                  Target ini di bawah {chosen.kcal < bmr ? 'BMR Anda' : `batas aman umum (${r(minSafe)} kkal)`}. Sebaiknya tidak dilakukan jangka panjang tanpa pengawasan.
                </p>
              )}

              <div className="macro-split">
                <div><span className="muted small">Protein</span><b>{m.protein} g</b></div>
                <div><span className="muted small">Karbo</span><b>{m.carbs} g</b></div>
                <div><span className="muted small">Lemak</span><b>{m.fat} g</b></div>
              </div>

              <div className="calc-actions">
                <button className="btn primary" onClick={() => applyTarget(chosen.kcal, chosen.goal)}>
                  Pakai {r(chosen.kcal)} kkal sebagai target
                </button>
              </div>
            </>
          )}
        </div>

        {/* ---------- Actual TDEE from data ---------- */}
        <div className="card">
          <div className="card-head">
            <h2>Kebutuhan sebenarnya (dari data)</h2>
            <select className="w-auto" value={days} onChange={e => setDays(+e.target.value)}>
              <option value={14}>14 hari</option>
              <option value={28}>28 hari</option>
              <option value={56}>56 hari</option>
            </select>
          </div>
          <p className="muted small" style={{ marginBottom: 12 }}>
            Rumus hanya perkiraan. Dari kalori yang Anda catat dan perubahan berat badan nyata, kita bisa menghitung
            berapa kalori yang <i>benar-benar</i> Anda bakar per hari.
          </p>

          {!actual ? <p className="muted">Menghitung…</p> : (
            <>
              <div className="kv">
                <span className="k">Periode</span>
                <span className="v">{fmtDate(actual.start, { day: 'numeric', month: 'short' })} – {fmtDate(actual.end, { day: 'numeric', month: 'short' })}</span>
                <span className="k">Hari tercatat</span><span className="v">{actual.loggedDays} / {actual.days} hari</span>
                <span className="k">Penimbangan</span><span className="v">{actual.weighIns}×</span>
                <span className="k">Rata-rata kalori masuk</span><span className="v">{actual.avgIntake === null ? '—' : `${r(actual.avgIntake)} kkal`}</span>
                <span className="k">Tren berat</span><span className="v">{actual.weeklyChange === null ? '—' : `${signed(actual.weeklyChange, r1)} kg/minggu`}</span>
              </div>

              {actual.tdee === null ? (
                <div className="notice">
                  <b>Data belum cukup.</b>
                  <ul>{actual.issues.map(x => <li key={x}>{x}</li>)}</ul>
                  Catat semua makanan setiap hari dan timbang badan 2–3x seminggu (pagi, setelah buang air, sebelum makan).
                </div>
              ) : (
                <>
                  <div className="calc-result">
                    <div className="muted small">TDEE sebenarnya · keyakinan {actual.confidence}</div>
                    <div className="calc-big"><span>{r(actual.tdee)}</span> kkal/hari</div>
                    <p className="muted small">
                      Rumus: {r(tdee)} kkal → selisih <b className={actual.tdee - tdee >= 0 ? 'pos' : 'neg'}>{signed(actual.tdee - tdee, r)} kkal</b>
                      {Math.abs(actual.tdee - tdee) > 200 && ' (metabolisme/aktivitas Anda berbeda dari perkiraan rumus)'}
                    </p>
                  </div>
                  <p className="small">
                    Untuk tujuan <b>{goalName}</b> ({goalAdj ? signed(goalAdj, r) : '±0'} kkal), target yang disarankan:
                    <b> {r(Math.max(minSafe, actual.tdee + goalAdj))} kkal/hari</b>.
                  </p>
                  <div className="calc-actions" style={{ marginTop: 12 }}>
                    <button className="btn primary" onClick={() => applyTarget(Math.max(minSafe, actual.tdee + goalAdj), profile.goal)}>
                      Pakai sebagai target
                    </button>
                  </div>
                </>
              )}
              <p className="hint muted small" style={{ marginTop: 12 }}>
                Cara hitung: rata-rata kalori masuk − (tren berat kg/hari × 7.700 kkal). Hari ini tidak dihitung karena lognya belum lengkap.
              </p>
            </>
          )}
        </div>
      </div>
    </>
  );
}
