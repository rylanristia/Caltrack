'use client';
import { useEffect, useMemo, useState } from 'react';
import { api, toast, today, r, r1, MEALS, parseServing } from '@/lib/client';
import NeedsCalc from '@/components/NeedsCalc';

// MET values (Compendium of Physical Activities, rounded)
const ACTIVITIES = [
  ['Jalan santai (4 km/j)', 3.5, 'cardio'],
  ['Jalan cepat (6 km/j)', 5, 'cardio'],
  ['Jogging (8 km/j)', 8, 'cardio'],
  ['Lari (10 km/j)', 9.8, 'cardio'],
  ['Lari (12 km/j)', 11.5, 'cardio'],
  ['Bersepeda santai (<16 km/j)', 4, 'cardio'],
  ['Bersepeda sedang (19–22 km/j)', 8, 'cardio'],
  ['Renang santai', 6, 'cardio'],
  ['Lompat tali', 11, 'cardio'],
  ['HIIT / circuit training', 8, 'cardio'],
  ['Senam aerobik', 6.5, 'cardio'],
  ['Angkat beban (ringan–sedang)', 3.5, 'strength'],
  ['Angkat beban (berat / intens)', 6, 'strength'],
  ['Calisthenics (push up, pull up)', 3.8, 'strength'],
  ['Futsal / sepak bola', 7, 'cardio'],
  ['Badminton', 5.5, 'cardio'],
  ['Basket', 6.5, 'cardio'],
  ['Yoga', 2.5, 'mobility'],
  ['Stretching', 2.3, 'mobility'],
];

const n = v => (v === '' || isNaN(+v) ? 0 : +v);

const TABS = [
  ['needs', 'Kebutuhan kalori'],
  ['food', 'Kalori makanan'],
  ['burn', 'Kalori terbakar'],
];

export default function Calculator() {
  const [tab, setTab] = useState('needs');
  const [foods, setFoods] = useState([]);
  const [weight, setWeight] = useState(70);

  const loadFoods = () => api('/foods').then(setFoods);
  useEffect(() => {
    loadFoods();
    api('/profile').then(d => setWeight(d.targets.weight));
  }, []);

  return (
    <section>
      <div className="view-head">
        <div>
          <h1>Hitung Kalori</h1>
          <p className="muted">Hitung kebutuhan kalori harian, kalori makanan, dan kalori terbakar.</p>
        </div>
        <div className="segmented">
          {TABS.map(([k, l]) => (
            <button key={k} className={tab === k ? 'active' : ''} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>
      </div>
      {tab === 'needs' && <NeedsCalc />}
      {tab === 'food' && <div className="narrow"><FoodCalc foods={foods} onSaved={loadFoods} /></div>}
      {tab === 'burn' && <div className="narrow"><BurnCalc weight={weight} /></div>}
    </section>
  );
}

// ---------- Food calculator ----------
function FoodCalc({ foods, onSaved }) {
  const blank = { name: '', ref: '100', unit: 'g', calories: '', protein: '', carbs: '', fat: '' };
  const [f, setF] = useState(blank);
  const [amount, setAmount] = useState('100');
  const [meal, setMeal] = useState('lunch');
  const set = k => e => setF(s => ({ ...s, [k]: e.target.value }));

  function pickPreset(id) {
    const p = foods.find(x => x.id === +id);
    if (!p) return setF(blank);
    const { ref, unit } = parseServing(p.serving);
    setF({ name: p.name, ref: String(ref), unit, calories: String(p.calories), protein: String(p.protein), carbs: String(p.carbs), fat: String(p.fat) });
    setAmount(String(ref));
  }

  const fromMacros = n(f.protein) * 4 + n(f.carbs) * 4 + n(f.fat) * 9;
  const baseKcal = f.calories === '' ? fromMacros : n(f.calories);
  const factor = n(f.ref) > 0 ? n(amount) / n(f.ref) : 0;
  const res = {
    calories: baseKcal * factor,
    protein: n(f.protein) * factor,
    carbs: n(f.carbs) * factor,
    fat: n(f.fat) * factor,
  };
  const macroKcal = res.protein * 4 + res.carbs * 4 + res.fat * 9;
  const share = v => (macroKcal > 0 ? Math.round((v / macroKcal) * 100) : 0);

  async function addToLog() {
    await api('/food-logs', {
      method: 'POST',
      body: { date: today(), meal, name: `${f.name || 'Makanan'} (${r1(n(amount))} ${f.unit})`, qty: 1, ...res },
    });
    toast(`Ditambahkan ke ${MEALS[meal]} hari ini`);
  }

  async function saveAsPreset() {
    if (!f.name.trim()) return toast('Isi nama makanan dulu');
    await api('/foods', {
      method: 'POST',
      body: { name: f.name, serving: `${r1(n(amount))} ${f.unit}`, ...res },
    });
    toast('Disimpan sebagai preset');
    onSaved();
  }

  return (
    <div className="card">
      <div className="card-head"><h2>Kalori makanan</h2></div>
      <div className="form">
        <label>Ambil dari preset
          <select onChange={e => pickPreset(e.target.value)} defaultValue="">
            <option value="">— Isi manual —</option>
            {foods.map(p => <option key={p.id} value={p.id}>{p.name} ({p.serving})</option>)}
          </select>
        </label>
        <label>Nama makanan<input value={f.name} onChange={set('name')} placeholder="mis. Dada ayam" /></label>

        <div className="calc-group">
          <div className="calc-label">Nilai gizi per</div>
          <div className="row">
            <label className="w-sm">Jumlah<input type="number" step="any" min="0" value={f.ref} onChange={set('ref')} /></label>
            <label className="w-sm">Satuan<input value={f.unit} onChange={set('unit')} /></label>
            <label>Kalori<input type="number" step="any" min="0" value={f.calories} onChange={set('calories')} placeholder={fromMacros ? `${r(fromMacros)} (dari makro)` : 'kkal'} /></label>
          </div>
          <div className="row">
            <label>Protein (g)<input type="number" step="any" min="0" value={f.protein} onChange={set('protein')} /></label>
            <label>Karbo (g)<input type="number" step="any" min="0" value={f.carbs} onChange={set('carbs')} /></label>
            <label>Lemak (g)<input type="number" step="any" min="0" value={f.fat} onChange={set('fat')} /></label>
          </div>
          <p className="hint muted small">Kosongkan kalori untuk menghitung otomatis dari makro (protein & karbo 4 kkal/g, lemak 9 kkal/g).</p>
        </div>

        <label>Jumlah yang dimakan ({f.unit || 'satuan'})
          <input type="number" step="any" min="0" value={amount} onChange={e => setAmount(e.target.value)} />
        </label>
      </div>

      <div className="calc-result">
        <div className="calc-big"><span>{r(res.calories)}</span> kkal</div>
        <div className="calc-macros">
          <div><i className="sw" style={{ background: 'var(--protein)' }} /> Protein <b>{r1(res.protein)} g</b> <span className="muted">{share(res.protein * 4)}%</span></div>
          <div><i className="sw" style={{ background: 'var(--carbs)' }} /> Karbo <b>{r1(res.carbs)} g</b> <span className="muted">{share(res.carbs * 4)}%</span></div>
          <div><i className="sw" style={{ background: 'var(--fat)' }} /> Lemak <b>{r1(res.fat)} g</b> <span className="muted">{share(res.fat * 9)}%</span></div>
        </div>
        {macroKcal > 0 && (
          <div className="stackbar">
            <span style={{ width: `${share(res.protein * 4)}%`, background: 'var(--protein)' }} />
            <span style={{ width: `${share(res.carbs * 4)}%`, background: 'var(--carbs)' }} />
            <span style={{ width: `${share(res.fat * 9)}%`, background: 'var(--fat)' }} />
          </div>
        )}
      </div>

      <div className="calc-actions">
        <select value={meal} onChange={e => setMeal(e.target.value)}>
          {Object.entries(MEALS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <button className="btn primary" onClick={addToLog} disabled={!res.calories}>Tambah ke log hari ini</button>
        <button className="btn" onClick={saveAsPreset} disabled={!res.calories}>Simpan sebagai preset</button>
      </div>
    </div>
  );
}

// ---------- Calories-burned calculator ----------
function BurnCalc({ weight: initialWeight }) {
  const [idx, setIdx] = useState(2);
  const [minutes, setMinutes] = useState('30');
  const [weight, setWeight] = useState(String(initialWeight));
  useEffect(() => setWeight(String(initialWeight)), [initialWeight]);

  const [name, met, category] = ACTIVITIES[idx];
  const kcal = (met * 3.5 * n(weight) / 200) * n(minutes);
  const perMin = (met * 3.5 * n(weight)) / 200;

  // Compare with the other activities for the same time & weight
  const ranking = useMemo(
    () => ACTIVITIES.map(([a, m]) => [a, (m * 3.5 * n(weight) / 200) * n(minutes)]).sort((a, b) => b[1] - a[1]),
    [weight, minutes],
  );
  const maxRank = ranking[0]?.[1] || 1;

  async function logIt() {
    await api('/workout-logs', {
      method: 'POST',
      body: { date: today(), name, duration_min: n(minutes), calories_burned: Math.round(kcal) },
    });
    toast('Dicatat ke latihan hari ini');
  }

  return (
    <div className="card">
      <div className="card-head"><h2>Kalori terbakar</h2><span className="tag">{category}</span></div>
      <div className="form">
        <label>Aktivitas
          <select value={idx} onChange={e => setIdx(+e.target.value)}>
            {ACTIVITIES.map(([a, m], i) => <option key={a} value={i}>{a} · MET {m}</option>)}
          </select>
        </label>
        <div className="row">
          <label>Durasi (menit)<input type="number" min="0" step="any" value={minutes} onChange={e => setMinutes(e.target.value)} /></label>
          <label>Berat badan (kg)<input type="number" min="20" step="0.1" value={weight} onChange={e => setWeight(e.target.value)} /></label>
        </div>
      </div>

      <div className="calc-result">
        <div className="calc-big"><span>{r(kcal)}</span> kkal</div>
        <p className="muted small">≈ {r1(perMin)} kkal/menit · rumus MET × 3,5 × berat ÷ 200 × menit</p>
      </div>

      <div className="calc-actions">
        <button className="btn primary" onClick={logIt} disabled={!kcal}>Catat ke latihan hari ini</button>
      </div>

      <h3 className="sub">Perbandingan ({r(n(minutes))} menit)</h3>
      <ul className="rank">
        {ranking.slice(0, 8).map(([a, k]) => (
          <li key={a} className={a === name ? 'active' : ''}>
            <span className="rank-name">{a}</span>
            <span className="rank-bar"><span style={{ width: `${(k / maxRank) * 100}%` }} /></span>
            <span className="num">{r(k)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
