'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  api, toast, today, fmtDate, r, r1, pct, MEALS,
  parseServing, amountToQty, qtyToAmount, fmtAmount,
} from '@/lib/client';
import { CategoryChips, Del, Modal, ModalActions } from '@/components/ui';
import { PresetForm } from '@/components/FoodsView';

const emptyDraft = () => ({ id: null, name: '', notes: '', items: [] }); // items: [{ food_id, amount }]
const defaultSlot = () => {
  const h = new Date().getHours();
  return h < 10 ? 'breakfast' : h < 15 ? 'lunch' : h < 18 ? 'snack' : 'dinner';
};

export default function MealsView() {
  const [foods, setFoods] = useState([]);
  const [meals, setMeals] = useState(null);
  const [target, setTarget] = useState(null);
  const [draft, setDraft] = useState(null); // null = builder closed
  const [logMeal, setLogMeal] = useState(null);

  const load = useCallback(async () => {
    const [f, m, p] = await Promise.all([api('/foods'), api('/meals'), api('/profile')]);
    setFoods(f); setMeals(m); setTarget(p.targets);
  }, []);
  useEffect(() => { load(); }, [load]);

  const openEdit = m => setDraft({
    id: m.id, name: m.name, notes: m.notes || '',
    items: m.items.map(i => ({ food_id: i.food_id, amount: String(qtyToAmount(i.qty, i.serving)) })),
  });

  async function remove(m) {
    if (!confirm(`Hapus meal "${m.name}"?`)) return;
    await api('/meals/' + m.id, { method: 'DELETE' });
    toast('Meal dihapus');
    load();
  }

  if (!meals) return <p className="muted">Memuat…</p>;

  return (
    <>
      <div className="card">
        <div className="card-head">
          <h2>Meal tersimpan <span className="muted small">({meals.length})</span></h2>
          <button className="btn primary" onClick={() => setDraft(emptyDraft())}>+ Buat meal</button>
        </div>
        {meals.length ? (
          <div className="meal-grid">
            {meals.map(m => (
              <MealCard key={m.id} m={m} onLog={() => setLogMeal(m)} onEdit={() => openEdit(m)} onDelete={() => remove(m)} />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <p>Belum ada meal. Gabungkan beberapa bahan (mis. nasi + ayam + sayur) jadi satu meal yang bisa dicatat sekali klik.</p>
            <button className="btn primary" onClick={() => setDraft(emptyDraft())}>+ Buat meal pertama</button>
          </div>
        )}
      </div>

      <Modal open={!!draft} onClose={() => setDraft(null)} size="lg" title={draft?.id ? 'Edit meal' : 'Buat meal baru'}>
        {draft && (
          <MealBuilder
            draft={draft} setDraft={setDraft} foods={foods} target={target}
            onFoodsChanged={setFoods}
            onCancel={() => setDraft(null)}
            onSaved={() => { setDraft(null); load(); }}
          />
        )}
      </Modal>

      <Modal open={!!logMeal} onClose={() => setLogMeal(null)} size="sm" title="Catat makan" subtitle={logMeal?.name}>
        {logMeal && <LogMealForm m={logMeal} onCancel={() => setLogMeal(null)} onSaved={() => setLogMeal(null)} />}
      </Modal>
    </>
  );
}

// ---------- Builder (inside the large modal) ----------
function MealBuilder({ draft, setDraft, foods, target, onFoodsChanged, onCancel, onSaved }) {
  const [presetModal, setPresetModal] = useState(false);
  const nameRef = useRef(null);
  useEffect(() => { if (!draft.id) nameRef.current?.focus(); }, [draft.id]);

  const foodById = useMemo(() => Object.fromEntries(foods.map(f => [f.id, f])), [foods]);

  function addFood(f) {
    setDraft(d => {
      const ref = parseServing(f.serving).ref;
      const existing = d.items.find(i => i.food_id === f.id);
      const items = existing
        ? d.items.map(i => (i.food_id === f.id ? { ...i, amount: String(+i.amount + ref) } : i))
        : [...d.items, { food_id: f.id, amount: String(ref) }];
      return { ...d, items };
    });
  }
  const setAmount = (foodId, amount) => setDraft(d => ({ ...d, items: d.items.map(i => (i.food_id === foodId ? { ...i, amount } : i)) }));
  const removeItem = foodId => setDraft(d => ({ ...d, items: d.items.filter(i => i.food_id !== foodId) }));

  // Live totals
  const rows = draft.items.map(i => {
    const f = foodById[i.food_id];
    if (!f) return null;
    const q = +i.amount > 0 ? amountToQty(i.amount, f.serving) : 0;
    return { ...i, f, unit: parseServing(f.serving).unit, cal: f.calories * q, p: f.protein * q, c: f.carbs * q, fat: f.fat * q };
  }).filter(Boolean);
  const tot = rows.reduce((a, x) => ({ cal: a.cal + x.cal, p: a.p + x.p, c: a.c + x.c, f: a.f + x.fat }), { cal: 0, p: 0, c: 0, f: 0 });
  const valid = draft.name.trim() && rows.some(x => +x.amount > 0);

  async function submit(e) {
    e.preventDefault();
    const body = {
      name: draft.name,
      notes: draft.notes,
      items: rows.filter(x => +x.amount > 0).map(x => ({ food_id: x.food_id, qty: amountToQty(x.amount, x.f.serving) })),
    };
    if (draft.id) await api('/meals/' + draft.id, { method: 'PUT', body });
    else await api('/meals', { method: 'POST', body });
    toast(draft.id ? 'Meal diperbarui' : 'Meal disimpan');
    onSaved();
  }

  return (
    <>
      <form className="builder" onSubmit={submit}>
        <div className="builder-main">
          <div className="form">
            <label>Nama meal
              <input ref={nameRef} required value={draft.name} onChange={e => setDraft(d => ({ ...d, name: e.target.value }))}
                placeholder="mis. Nasi ayam brokoli, Sarapan oat" />
            </label>
          </div>

          <h3 className="sub">Bahan ({rows.length})</h3>
          {rows.length ? (
            <ul className="list ingredients">
              {rows.map(x => (
                <li key={x.food_id}>
                  <div className="grow">
                    <div className="title">{x.f.name}</div>
                    <div className="meta">P {r1(x.p)} · K {r1(x.c)} · L {r1(x.fat)}</div>
                  </div>
                  <div className="amount">
                    <input type="number" min="0" step="any" value={x.amount} onChange={e => setAmount(x.food_id, e.target.value)} aria-label={`Jumlah ${x.f.name}`} />
                    <span className="muted small">{x.unit}</span>
                  </div>
                  <span className="num kcal">{r(x.cal)} kkal</span>
                  <Del onClick={() => removeItem(x.food_id)} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty">Belum ada bahan. Klik bahan di daftar untuk menambahkan.</p>
          )}

          <div className="calc-result meal-total">
            <div>
              <div className="muted small">Total meal</div>
              <div className="calc-big"><span>{r(tot.cal)}</span> kkal</div>
              {target && tot.cal > 0 && <div className="muted small">{r(pct(tot.cal, target.calories))}% dari target harian ({r(target.calories)} kkal)</div>}
            </div>
            <div className="macro-split">
              <div><span className="muted small">Protein</span><b>{r1(tot.p)} g</b></div>
              <div><span className="muted small">Karbo</span><b>{r1(tot.c)} g</b></div>
              <div><span className="muted small">Lemak</span><b>{r1(tot.f)} g</b></div>
            </div>
            <MacroStack p={tot.p} c={tot.c} f={tot.f} />
          </div>

          <div className="form" style={{ marginTop: 12 }}>
            <label>Catatan (opsional)
              <input value={draft.notes} onChange={e => setDraft(d => ({ ...d, notes: e.target.value }))} placeholder="mis. cara masak, untuk makan siang" />
            </label>
          </div>
        </div>

        <FoodPicker foods={foods} selected={new Set(draft.items.map(i => i.food_id))} onAdd={addFood} onNewPreset={() => setPresetModal(true)} />

        <div className="builder-actions">
          <ModalActions onCancel={onCancel} disabled={!valid} submitLabel={draft.id ? 'Simpan perubahan' : 'Simpan meal'}>
            <span className="muted small">Nilai gizi dihitung dari preset makanan.</span>
          </ModalActions>
        </div>
      </form>

      {/* Stacked modal: create a preset without losing the meal draft */}
      <Modal open={presetModal} onClose={() => setPresetModal(false)} title="Preset baru" subtitle="Akan langsung ditambahkan ke meal">
        {presetModal && (
          <PresetForm
            onCancel={() => setPresetModal(false)}
            onSaved={async food => {
              setPresetModal(false);
              onFoodsChanged(await api('/foods'));
              if (food?.id) addFood(food);
            }}
          />
        )}
      </Modal>
    </>
  );
}

function MacroStack({ p, c, f }) {
  const total = p * 4 + c * 4 + f * 9;
  if (!total) return null;
  return (
    <div className="stackbar" title={`Protein ${r(p * 400 / total)}% · Karbo ${r(c * 400 / total)}% · Lemak ${r(f * 900 / total)}%`}>
      <span style={{ width: `${(p * 4 / total) * 100}%`, background: 'var(--protein)' }} />
      <span style={{ width: `${(c * 4 / total) * 100}%`, background: 'var(--carbs)' }} />
      <span style={{ width: `${(f * 9 / total) * 100}%`, background: 'var(--fat)' }} />
    </div>
  );
}

function FoodPicker({ foods, selected, onAdd, onNewPreset }) {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('');
  const q = query.trim().toLowerCase();
  const list = foods.filter(f => (!cat || (f.category || 'lainnya') === cat) && (!q || f.name.toLowerCase().includes(q)));

  return (
    <div className="builder-picker">
      <div className="card-head">
        <h2>Bahan makanan <span className="muted small">({foods.length})</span></h2>
        <button type="button" className="slot-add" onClick={onNewPreset}>+ Preset baru</button>
      </div>
      <input type="search" placeholder="Cari bahan…" value={query} onChange={e => setQuery(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (list[0]) onAdd(list[0]); } }} />
      <CategoryChips value={cat} onChange={setCat} foods={foods} />
      <ul className="list compact picker-list">
        {list.length ? list.map(f => (
          <li key={f.id} className="clickable-row" onClick={() => onAdd(f)}>
            <button type="button" className="add-btn" aria-label={`Tambah ${f.name}`}>+</button>
            <div className="grow">
              <div className="title">{f.name}{selected.has(f.id) && <span className="tag in-meal">✓</span>}</div>
              <div className="meta">{f.serving} · P {r1(f.protein)} · K {r1(f.carbs)} · L {r1(f.fat)}</div>
            </div>
            <span className="num">{r(f.calories)}</span>
          </li>
        )) : (
          <li className="empty">Tidak ada bahan yang cocok. <button type="button" className="slot-add" onClick={onNewPreset}>Buat preset baru</button></li>
        )}
      </ul>
    </div>
  );
}

function MealCard({ m, onLog, onEdit, onDelete }) {
  return (
    <div className="meal-card">
      <div className="meal-card-head">
        <div>
          <div className="title">{m.name}</div>
          {m.notes && <div className="meta">{m.notes}</div>}
        </div>
        <div className="num"><b>{r(m.calories)}</b> <span className="muted small">kkal</span></div>
      </div>
      <div className="meta">P {r1(m.protein)}g · K {r1(m.carbs)}g · L {r1(m.fat)}g</div>
      <MacroStack p={m.protein} c={m.carbs} f={m.fat} />
      <ul className="ing-list">
        {m.items.map(i => (
          <li key={i.id}><span>{i.name}</span><span className="muted">{fmtAmount(i.qty, i.serving)} · {r(i.calories)}</span></li>
        ))}
      </ul>
      <div className="meal-card-actions">
        <button className="btn sm primary" onClick={onLog}>Catat makan</button>
        <button className="btn sm" onClick={onEdit}>Edit</button>
        <Del onClick={onDelete} />
      </div>
    </div>
  );
}

function LogMealForm({ m, onCancel, onSaved }) {
  const [portion, setPortion] = useState('1');
  const ref = useRef(null);
  useEffect(() => { ref.current.portion.select(); }, []);

  async function submit(e) {
    e.preventDefault();
    const f = e.currentTarget;
    const date = f.date.value, slot = f.meal.value;
    await api('/food-logs', {
      method: 'POST',
      body: { date, meal: slot, name: m.name, qty: +portion || 1, calories: m.calories, protein: m.protein, carbs: m.carbs, fat: m.fat },
    });
    toast(`${m.name} → ${MEALS[slot]}, ${fmtDate(date, { day: 'numeric', month: 'short' })}`);
    onSaved();
  }

  const k = +portion || 0;
  return (
    <form ref={ref} className="form" onSubmit={submit}>
      <div className="row">
        <label>Tanggal<input type="date" name="date" required defaultValue={today()} /></label>
        <label>Waktu makan
          <select name="meal" defaultValue={defaultSlot()}>
            {Object.entries(MEALS).map(([key, v]) => <option key={key} value={key}>{v}</option>)}
          </select>
        </label>
      </div>
      <label>Porsi
        <input name="portion" type="number" min="0.25" step="0.25" required value={portion} onChange={e => setPortion(e.target.value)} />
      </label>
      <div className="calc-result">
        <div className="calc-big"><span>{r(m.calories * k)}</span> kkal</div>
        <div className="muted small">P {r1(m.protein * k)}g · K {r1(m.carbs * k)}g · L {r1(m.fat * k)}g</div>
      </div>
      <ModalActions onCancel={onCancel} submitLabel="Catat" />
    </form>
  );
}
