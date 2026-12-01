'use client';
import { useState } from 'react';
import Link from 'next/link';
import { r, r1 } from '@/lib/client';
import { CategoryChips } from '@/components/ui';

// Quick-add list of food presets for the calorie log.
// Managing presets lives on /food?tab=presets (everyone adds & edits; admins also delete).
export default function FoodPresets({ foods, onUse, onQuickAdd }) {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState('');

  const q = query.trim().toLowerCase();
  const list = foods.filter(f => (!cat || (f.category || 'lainnya') === cat) && (!q || f.name.toLowerCase().includes(q)));

  return (
    <div className="card">
      <div className="card-head">
        <h2>Preset makanan <span className="muted small">({foods.length})</span></h2>
        <Link href="/food?tab=presets" className="link small">Kelola preset →</Link>
      </div>

      <input className="preset-search" type="search" placeholder="Cari preset…" value={query} onChange={e => setQuery(e.target.value)} />
      <CategoryChips value={cat} onChange={setCat} foods={foods} />

      <ul className="list compact picker-list">
        {list.length ? list.map(f => (
          <li key={f.id}>
            <button className="add-btn" onClick={() => onQuickAdd(f)} title="Tambah langsung ke log (1 takaran)">+</button>
            <div className="grow clickable" onClick={() => onUse(f)} title="Isi ke form untuk atur porsi">
              <div className="title">{f.name}</div>
              <div className="meta">{f.serving} · P {r1(f.protein)} · K {r1(f.carbs)} · L {r1(f.fat)}</div>
            </div>
            <span className="num">{r(f.calories)} kkal</span>
          </li>
        )) : (
          <li className="empty">
            {q || cat ? 'Tidak ada preset yang cocok. ' : 'Belum ada preset. '}
            <Link href="/food?tab=presets&new=1" className="link">Tambah preset baru</Link>
          </li>
        )}
      </ul>
      <p className="hint muted small">Klik <b>+</b> untuk langsung mencatat 1 takaran, atau klik nama untuk mengatur porsi di form.</p>
    </div>
  );
}
