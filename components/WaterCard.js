'use client';
import { useCallback, useEffect, useState } from 'react';
import { api, toast, fmtDate, pct } from '@/lib/client';
import { Del, Modal, ModalActions } from '@/components/ui';

// Quick-add sizes (ml)
const QUICK = [
  [250, 'Gelas'],
  [600, 'Botol'],
  [1500, 'Botol besar'],
];

export const fmtL = ml => `${(ml / 1000).toLocaleString('id-ID', { maximumFractionDigits: 2 })} L`;
const fmtMl = ml => `${Math.round(ml).toLocaleString('id-ID')} ml`;
// created_at is UTC from SQLite ("YYYY-MM-DD HH:MM:SS") → local clock time
const fmtTime = s => new Date(s.replace(' ', 'T') + 'Z').toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

/**
 * Drinking-water tracker for one day.
 * targets: { water, waterAuto, waterCustom } from /api/profile; onTargetChange reloads them.
 */
export default function WaterCard({ date, targets, onTargetChange }) {
  const [data, setData] = useState(null);
  const [modal, setModal] = useState(null); // null | 'custom' | 'target'
  const [showAll, setShowAll] = useState(false);

  const load = useCallback(() => api('/water?date=' + date).then(setData), [date]);
  useEffect(() => { load(); setShowAll(false); }, [load]);

  async function add(ml) {
    await api('/water', { method: 'POST', body: { date, ml } });
    toast(`+${fmtMl(ml)} air`);
    load();
  }

  async function remove(id) {
    await api('/water/' + id, { method: 'DELETE' });
    load();
  }

  const target = targets.water;
  const total = data?.total ?? 0;
  const left = target - total;
  const logs = data?.logs ?? [];
  const visible = showAll ? logs : logs.slice(0, 5);

  return (
    <div className="card water-card">
      <div className="card-head">
        <h2>Air mineral</h2>
        <button className="slot-add" onClick={() => setModal('target')}>Target {fmtL(target)}{targets.waterCustom ? ' · kustom' : ''}</button>
      </div>

      <div className="water-total">
        <span className="water-big">{fmtL(total)}</span>
        <span className="muted">/ {fmtL(target)}</span>
        <span className="water-pct">{Math.round((total / target) * 100)}%</span>
      </div>
      <div className="bar water-bar"><span style={{ width: `${pct(total, target)}%` }} /></div>
      <p className="muted small water-left">
        {left > 0 ? `Kurang ${fmtL(left)} lagi (≈ ${Math.ceil(left / 250)} gelas)` : 'Target hari ini tercapai 🎉'}
      </p>

      <div className="water-quick">
        {QUICK.map(([ml, label]) => (
          <button key={ml} className="btn water-btn" onClick={() => add(ml)}>
            <b>+{ml >= 1000 ? fmtL(ml) : `${ml} ml`}</b><span>{label}</span>
          </button>
        ))}
        <button className="btn water-btn" onClick={() => setModal('custom')}><b>+ …</b><span>Lainnya</span></button>
      </div>

      {logs.length > 0 && (
        <ul className="list compact water-list">
          {visible.map(l => (
            <li key={l.id}>
              <span className="water-dot" aria-hidden />
              <div className="grow"><div className="title">{fmtMl(l.ml)}</div></div>
              <span className="muted small">{fmtTime(l.created_at)}</span>
              <Del onClick={() => remove(l.id)} />
            </li>
          ))}
          {logs.length > 5 && (
            <li className="empty">
              <button className="slot-add" onClick={() => setShowAll(v => !v)}>
                {showAll ? 'Tampilkan lebih sedikit' : `Lihat semua (${logs.length})`}
              </button>
            </li>
          )}
        </ul>
      )}

      <Modal open={modal === 'custom'} onClose={() => setModal(null)} title="Tambah air minum" subtitle={fmtDate(date)} size="sm">
        {modal === 'custom' && (
          <CustomForm onCancel={() => setModal(null)} onSubmit={async ml => { await add(ml); setModal(null); }} />
        )}
      </Modal>

      <Modal open={modal === 'target'} onClose={() => setModal(null)} title="Target air harian" size="sm">
        {modal === 'target' && (
          <TargetForm targets={targets} onCancel={() => setModal(null)}
            onSaved={() => { setModal(null); onTargetChange?.(); }} />
        )}
      </Modal>
    </div>
  );
}

function CustomForm({ onCancel, onSubmit }) {
  const [ml, setMl] = useState('');
  return (
    <form className="form" onSubmit={e => { e.preventDefault(); if (+ml > 0) onSubmit(+ml); }}>
      <label>Jumlah (ml)
        <input type="number" min="10" max="5000" step="1" required autoFocus value={ml} onChange={e => setMl(e.target.value)} placeholder="mis. 330" />
      </label>
      <div className="chips">
        {[100, 200, 330, 500, 750, 1000].map(v => (
          <button type="button" key={v} className={`chip ${+ml === v ? 'active' : ''}`} onClick={() => setMl(String(v))}>{v} ml</button>
        ))}
      </div>
      <ModalActions onCancel={onCancel} submitLabel="Tambah" />
    </form>
  );
}

function TargetForm({ targets, onCancel, onSaved }) {
  const [value, setValue] = useState(targets.waterCustom ? String(targets.water) : '');

  async function save(water_target_ml) {
    await api('/profile', { method: 'PUT', body: { water_target_ml } });
    toast(water_target_ml ? `Target air ${fmtL(water_target_ml)}` : 'Target air kembali otomatis');
    onSaved();
  }

  return (
    <form className="form" onSubmit={e => { e.preventDefault(); save(value === '' ? null : +value); }}>
      <label>Target (ml per hari)
        <input type="number" min="500" max="8000" step="50" autoFocus value={value} onChange={e => setValue(e.target.value)}
          placeholder={`${targets.waterAuto} (otomatis)`} />
      </label>
      <p className="hint muted small">
        Otomatis: 35 ml × berat badan = <b>{fmtL(targets.waterAuto)}</b>. Tambah sekitar 0,5–1 L saat banyak berkeringat
        atau latihan. Kosongkan untuk memakai nilai otomatis.
      </p>
      <ModalActions onCancel={onCancel} submitLabel="Simpan target">
        {targets.waterCustom && <button type="button" className="btn" onClick={() => save(null)}>Pakai otomatis</button>}
      </ModalActions>
    </form>
  );
}
