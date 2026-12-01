'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, toast, formData, r, r1, FOOD_CATEGORIES } from '@/lib/client';
import { CategoryChips, Del, Modal, ModalActions } from '@/components/ui';
import DataTable from '@/components/DataTable';
import { useIsAdmin } from '@/components/UserContext';

export default function FoodsView({ focusNew = false }) {
  const [foods, setFoods] = useState(null);
  const [modal, setModal] = useState(null); // null | { food? }
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('');
  const isAdmin = useIsAdmin(); // everyone adds & edits master presets; only admins delete

  const load = useCallback(() => api('/foods').then(setFoods), []);
  useEffect(() => { load(); }, [load]);

  // Opened via "+ Preset baru" from elsewhere → open the add form straight away
  useEffect(() => { if (focusNew) setModal({}); }, [focusNew]);

  async function remove(f) {
    if (!confirm(`Hapus preset "${f.name}"?\nPreset ini master, jadi akan hilang untuk semua pengguna.`)) return;
    await api('/foods/' + f.id, { method: 'DELETE' });
    toast('Preset dihapus');
    load();
  }

  if (!foods) return <p className="muted">Memuat…</p>;

  const q = query.trim().toLowerCase();
  const list = foods.filter(f => (!cat || (f.category || 'lainnya') === cat) && (!q || f.name.toLowerCase().includes(q)));

  const columns = [
    {
      key: 'name', label: 'Makanan', value: f => f.name,
      render: f => (
        <div className="food-name">
          <div className="title">{f.name}</div>
          <div className="meta">{f.serving}</div>
        </div>
      ),
    },
    {
      key: 'category', label: 'Kategori', className: 'hide-sm',
      value: f => FOOD_CATEGORIES[f.category] || 'Lainnya',
      render: f => <span className="tag">{FOOD_CATEGORIES[f.category] || 'Lainnya'}</span>,
    },
    { key: 'calories', label: 'Kalori', align: 'right', value: f => f.calories, render: f => <b>{r(f.calories)}</b> },
    { key: 'protein', label: 'Protein', align: 'right', className: 'hide-sm', value: f => f.protein, render: f => `${r1(f.protein)} g` },
    { key: 'carbs', label: 'Karbo', align: 'right', className: 'hide-sm', value: f => f.carbs, render: f => `${r1(f.carbs)} g` },
    { key: 'fat', label: 'Lemak', align: 'right', className: 'hide-sm', value: f => f.fat, render: f => `${r1(f.fat)} g` },
    {
      key: 'actions', label: '', align: 'right', width: '1%',
      render: f => (
        <span className="row-actions">
          <button className="btn sm" onClick={() => setModal({ food: f })}>Edit</button>
          {isAdmin && <Del onClick={() => remove(f)} />}
        </span>
      ),
    },
  ].filter(Boolean);

  return (
    <>
      <div className="card">
        <div className="card-head">
          <h2>Master preset <span className="muted small">({list.length}{list.length !== foods.length ? ` dari ${foods.length}` : ''})</span></h2>
          <button className="btn primary" onClick={() => setModal({})}>+ Preset baru</button>
        </div>
        <div className="dt-toolbar">
          <input type="search" placeholder="Cari makanan…" value={query} onChange={e => setQuery(e.target.value)} />
        </div>
        <CategoryChips value={cat} onChange={setCat} foods={foods} />

        <DataTable
          rows={list}
          columns={columns}
          initialSort={{ key: 'name', dir: 'asc' }}
          resetKey={`${q}|${cat}`}
          empty={q || cat ? 'Tidak ada preset yang cocok.' : 'Belum ada preset.'}
        />
        <p className="hint muted small">
          Master preset dipakai bersama semua pengguna: preset baru dan perubahan langsung berlaku untuk semua.
          {isAdmin ? ' Hapus hanya bisa dilakukan admin.' : ' Menghapus preset hanya bisa dilakukan admin.'}
          {' '}Nilai gizi per 1 takaran; klik judul kolom untuk mengurutkan.
        </p>
      </div>

      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.food ? 'Edit preset' : 'Preset baru'}
        subtitle={modal?.food?.name}>
        {modal && (
          <PresetForm food={modal.food} defaultCat={cat} onCancel={() => setModal(null)}
            onSaved={() => { setModal(null); load(); }} />
        )}
      </Modal>
    </>
  );
}

export function PresetForm({ food, defaultCat, onCancel, onSaved }) {
  const ref = useRef(null);
  const [macros, setMacros] = useState({ protein: food?.protein ?? '', carbs: food?.carbs ?? '', fat: food?.fat ?? '' });
  useEffect(() => { ref.current.name.focus(); }, []);

  const n = v => (v === '' || isNaN(+v) ? 0 : +v);
  const macroKcal = Math.round(n(macros.protein) * 4 + n(macros.carbs) * 4 + n(macros.fat) * 9);
  const setMacro = k => e => setMacros(m => ({ ...m, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    const b = formData(e.currentTarget);
    if (b.calories === '') b.calories = macroKcal; // auto from macros when left empty
    const saved = food
      ? await api('/foods/' + food.id, { method: 'PUT', body: b })
      : await api('/foods', { method: 'POST', body: b });
    toast(`${b.name} ${food ? 'diperbarui' : 'ditambahkan'}`);
    onSaved(saved);
  }

  return (
    <form ref={ref} className="form" onSubmit={submit}>
      <label>Nama makanan<input name="name" required defaultValue={food?.name} placeholder="mis. Nasi goreng" /></label>
      <div className="row">
        <label>Takaran<input name="serving" defaultValue={food?.serving ?? '100 g'} placeholder="100 g / 1 butir" /></label>
        <label>Kategori
          <select name="category" defaultValue={food?.category || defaultCat || 'lainnya'}>
            {Object.entries(FOOD_CATEGORIES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
      </div>
      <div className="row">
        <label>Protein (g)<input name="protein" type="number" step="any" min="0" value={macros.protein} onChange={setMacro('protein')} /></label>
        <label>Karbo (g)<input name="carbs" type="number" step="any" min="0" value={macros.carbs} onChange={setMacro('carbs')} /></label>
        <label>Lemak (g)<input name="fat" type="number" step="any" min="0" value={macros.fat} onChange={setMacro('fat')} /></label>
      </div>
      <label>Kalori (kkal)
        <input name="calories" type="number" step="any" min="0" defaultValue={food?.calories}
          placeholder={macroKcal ? `${macroKcal} (otomatis dari makro)` : 'kkal per takaran'} />
      </label>
      <p className="hint muted small">
        Takaran pakai angka + satuan, mis. <code>100 g</code>, <code>200 ml</code>, <code>1 butir</code>. Untuk g/ml,
        jumlahnya bisa diatur per gram saat membuat meal. Kosongkan kalori untuk dihitung dari makro.
      </p>
      <ModalActions onCancel={onCancel} submitLabel={food ? 'Simpan perubahan' : 'Simpan preset'} />
    </form>
  );
}
