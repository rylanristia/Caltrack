'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { api, toast, today, fmtDate, formData, r, r1, MEALS } from '@/lib/client';
import { DateNav, Macros, Del, Modal, ModalActions } from '@/components/ui';
import FoodPresets from '@/components/FoodPresets';
import WaterCard from '@/components/WaterCard';

const defaultMeal = () => {
  const h = new Date().getHours();
  return h < 10 ? 'breakfast' : h < 15 ? 'lunch' : h < 18 ? 'snack' : 'dinner';
};

export default function Calories() {
  const [date, setDate] = useState(today);
  const [data, setData] = useState(null);
  const [slot, setSlot] = useState(defaultMeal); // target meal slot for quick-add
  const [modal, setModal] = useState(null); // null | { slot, food? }

  const load = useCallback(async () => {
    const [logs, foods, prof, sum, meals] = await Promise.all([
      api('/food-logs?date=' + date), api('/foods'), api('/profile'), api('/summary?date=' + date), api('/meals'),
    ]);
    setData({ logs, foods, meals, targets: prof.targets, burned: sum.week.at(-1).burned });
  }, [date]);

  useEffect(() => { load(); }, [load]);

  // Log 1 serving of a preset / meal straight away into the selected slot
  async function quickAdd(f) {
    await api('/food-logs', {
      method: 'POST',
      body: { date, meal: slot, name: f.name, qty: 1, calories: f.calories, protein: f.protein, carbs: f.carbs, fat: f.fat },
    });
    toast(`${f.name} → ${MEALS[slot]}`);
    load();
  }

  const del = async path => {
    await api(path, { method: 'DELETE' });
    load();
  };

  if (!data) return <p className="muted">Memuat…</p>;
  const { logs, foods, meals, targets: t, burned } = data;
  const tot = logs.reduce((a, l) => ({ cal: a.cal + l.calories, p: a.p + l.protein, c: a.c + l.carbs, f: a.f + l.fat }), { cal: 0, p: 0, c: 0, f: 0 });
  const remaining = t.calories - tot.cal + burned;

  return (
    <section>
      <div className="view-head">
        <h1>Calorie Tracker</h1>
        <div className="btn-row">
          <DateNav value={date} onChange={setDate} />
          <button className="btn primary" onClick={() => setModal({ slot })}>+ Tambah makanan</button>
        </div>
      </div>

      <div className="card">
        <div className="summary-row">
          <div><div className="k">Target</div><div className="v">{r(t.calories)}</div></div>
          <div><div className="k">Masuk</div><div className="v">{r(tot.cal)}</div></div>
          <div><div className="k">Terbakar</div><div className="v">{r(burned)}</div></div>
          <div><div className="k">Sisa</div><div className={`v ${remaining < 0 ? 'neg' : 'pos'}`}>{r(remaining)}</div></div>
          <div><Macros p={tot.p} c={tot.c} f={tot.f} t={t} short /></div>
        </div>
      </div>

      <div className="grid-2 wide-left">
        <div className="card">
          <div className="card-head"><h2>Log makanan</h2></div>
          {Object.entries(MEALS).map(([key, label]) => {
            const items = logs.filter(l => l.meal === key);
            return (
              <div className="meal" key={key}>
                <div className="meal-head">
                  <span>{label} <button className="slot-add" onClick={() => setModal({ slot: key })}>+ Tambah</button></span>
                  <span>{r(items.reduce((a, l) => a + l.calories, 0))} kkal</span>
                </div>
                <ul className="list compact">
                  {items.length ? items.map(l => (
                    <li key={l.id}>
                      <div className="grow">
                        <div className="title">{l.name}{l.qty !== 1 && <span className="muted"> ×{r1(l.qty)}</span>}</div>
                        <div className="meta">P {r1(l.protein)}g · K {r1(l.carbs)}g · L {r1(l.fat)}g</div>
                      </div>
                      <span className="num">{r(l.calories)} kkal</span>
                      <Del onClick={() => del('/food-logs/' + l.id)} />
                    </li>
                  )) : <li className="empty">Belum ada.</li>}
                </ul>
              </div>
            );
          })}
        </div>

        <div className="stack">
          <WaterCard date={date} targets={t} onTargetChange={load} />

          <div className="card quick-slot">
            <span className="muted small">Tombol <b>+</b> di bawah mencatat ke</span>
            <select value={slot} onChange={e => setSlot(e.target.value)} aria-label="Waktu makan untuk tambah cepat">
              {Object.entries(MEALS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>

          <div className="card">
            <div className="card-head">
              <h2>Meal saya <span className="muted small">({meals.length})</span></h2>
              <Link href="/food?tab=meals" className="link small">{meals.length ? 'Kelola →' : 'Buat meal →'}</Link>
            </div>
            <ul className="list compact">
              {meals.length ? meals.map(m => (
                <li key={m.id}>
                  <button className="add-btn" onClick={() => quickAdd(m)} title={`Catat 1 porsi ke ${MEALS[slot]}`}>+</button>
                  <div className="grow clickable" onClick={() => setModal({ slot, food: m })} title="Atur porsi">
                    <div className="title">{m.name}</div>
                    <div className="meta">{m.items.length} bahan · P {r1(m.protein)} · K {r1(m.carbs)} · L {r1(m.fat)}</div>
                  </div>
                  <span className="num">{r(m.calories)} kkal</span>
                </li>
              )) : <li className="empty">Gabungkan beberapa bahan jadi satu meal untuk dicatat sekali klik.</li>}
            </ul>
          </div>

          <FoodPresets foods={foods} onUse={f => setModal({ slot, food: f })} onQuickAdd={quickAdd} />
        </div>
      </div>

      <FoodLogModal
        open={!!modal}
        initial={modal}
        foods={foods}
        date={date}
        onClose={() => setModal(null)}
        onSaved={() => { setModal(null); load(); }}
      />
    </section>
  );
}

function FoodLogModal({ open, initial, foods, date, onClose, onSaved }) {
  return (
    <Modal open={open} onClose={onClose} title="Tambah makanan" subtitle={fmtDate(date)}>
      {initial && <FoodLogForm initial={initial} foods={foods} date={date} onCancel={onClose} onSaved={onSaved} />}
    </Modal>
  );
}

function FoodLogForm({ initial, foods, date, onCancel, onSaved }) {
  const formRef = useRef(null);
  const f0 = initial.food;

  function fillFood(f) {
    const form = formRef.current;
    form.name.value = f.name; form.calories.value = f.calories;
    form.protein.value = f.protein; form.carbs.value = f.carbs; form.fat.value = f.fat;
    form.qty.value = 1; form.save.checked = false;
    form.qty.focus(); form.qty.select();
  }

  useEffect(() => {
    const form = formRef.current;
    (f0 ? form.qty : form.search).focus();
    if (f0) form.qty.select();
  }, [f0]);

  async function submit(e) {
    e.preventDefault();
    const b = formData(e.currentTarget);
    delete b.search;
    if (b.save) await api('/foods', { method: 'POST', body: { ...b, serving: '1 porsi' } });
    await api('/food-logs', { method: 'POST', body: { ...b, date } });
    toast(`${b.name} → ${MEALS[b.meal]}`);
    onSaved();
  }

  return (
    <form ref={formRef} className="form" onSubmit={submit}>
      <label>Cari dari preset
        <input name="search" list="food-options" placeholder="Ketik nama makanan…" autoComplete="off"
          onChange={e => {
            const f = foods.find(x => x.name.toLowerCase() === e.target.value.trim().toLowerCase());
            if (f) { fillFood(f); e.target.value = ''; }
          }} />
        <datalist id="food-options">
          {foods.map(f => <option key={f.id} value={f.name}>{`${f.serving} · ${r(f.calories)} kkal`}</option>)}
        </datalist>
      </label>
      <div className="row">
        <label>Nama<input name="name" required defaultValue={f0?.name} /></label>
        <label className="w-sm">Porsi (x)<input name="qty" type="number" step="0.25" min="0.25" defaultValue="1" /></label>
      </div>
      <div className="row">
        <label>Kalori<input name="calories" type="number" step="any" min="0" required defaultValue={f0?.calories} /></label>
        <label>Protein (g)<input name="protein" type="number" step="any" min="0" defaultValue={f0?.protein ?? 0} /></label>
      </div>
      <div className="row">
        <label>Karbo (g)<input name="carbs" type="number" step="any" min="0" defaultValue={f0?.carbs ?? 0} /></label>
        <label>Lemak (g)<input name="fat" type="number" step="any" min="0" defaultValue={f0?.fat ?? 0} /></label>
      </div>
      <label>Waktu makan
        <select name="meal" defaultValue={initial.slot}>
          {Object.entries(MEALS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <p className="hint muted small">Nilai gizi diisi per 1 porsi; total dikali jumlah porsi.</p>
      <ModalActions onCancel={onCancel} submitLabel="Tambah">
        <label className="check"><input type="checkbox" name="save" /> Simpan juga sebagai preset</label>
      </ModalActions>
    </form>
  );
}
