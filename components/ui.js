'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { DAYS, fmtDate, parse, pct, r, r1, shiftDate, today, FOOD_CATEGORIES } from '@/lib/client';

const TABS = [
  ['/', 'Dashboard'],
  ['/calories', 'Kalori'],
  ['/food', 'Food'],
  ['/exercise', 'Latihan'],
  ['/progress', 'Progres'],
  ['/calculator', 'Hitung'],
  ['/profile', 'Profil'],
];

export function Nav({ user }) {
  const path = usePathname();
  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    window.location.assign('/login');
  }
  return (
    <header className="topbar">
      <div className="brand"><span className="dot" />CalTrack</div>
      {user && (
        <>
          {user.profile_complete && <nav className="tabs">
            {[...TABS, ...(user.role === 'admin' ? [['/admin', 'Admin']] : [])].map(([href, label]) => (
              <Link key={href} href={href} className={path === href ? 'active' : ''}>{label}</Link>
            ))}
          </nav>}
          <div className="user-menu">
            <span className="muted small" title="Login sebagai">@{user.username}</span>
            <button type="button" className="btn sm" onClick={logout}>Keluar</button>
          </div>
        </>
      )}
    </header>
  );
}

// The toast is a popover so it renders in the top layer, above an open modal
// (e.g. validation errors while a form modal is still open).
export function Toast() {
  const [msg, setMsg] = useState('');
  const [show, setShow] = useState(false);
  const ref = useRef(null);
  const timer = useRef(null);
  useEffect(() => {
    const on = e => {
      setMsg(e.detail); setShow(true);
      const el = ref.current;
      try { el.hidePopover(); el.showPopover(); } catch {} // re-show to move it to the top of the stack
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setShow(false), 2200);
    };
    window.addEventListener('toast', on);
    return () => window.removeEventListener('toast', on);
  }, []);
  return <div ref={ref} popover="manual" className={`toast ${show ? 'show' : ''}`} role="status">{msg}</div>;
}

// Modal built on <dialog>: Esc and backdrop click close it, focus is trapped,
// and children mount only while open so forms start fresh each time.
export function Modal({ open, onClose, title, subtitle, size = 'md', children }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={`modal modal-${size}`}
      onClose={onClose}
      onMouseDown={e => { if (e.target === ref.current) onClose(); }}
    >
      {open && (
        <div className="modal-box">
          <div className="modal-head">
            <div>
              <h2>{title}</h2>
              {subtitle && <p className="muted small">{subtitle}</p>}
            </div>
            <button type="button" className="icon modal-x" onClick={onClose} aria-label="Tutup">×</button>
          </div>
          <div className="modal-body">{children}</div>
        </div>
      )}
    </dialog>
  );
}

// Footer row for forms inside a modal
export function ModalActions({ onCancel, submitLabel = 'Simpan', disabled, danger = false, children }) {
  return (
    <div className="modal-actions">
      {children && <div className="modal-actions-left">{children}</div>}
      <button type="button" className="btn" onClick={onCancel}>Batal</button>
      <button type="submit" className={`btn ${danger ? 'danger' : 'primary'}`} disabled={disabled}>{submitLabel}</button>
    </div>
  );
}

export function MacroBar({ label, value, target, unit = 'g', color }) {
  const over = target > 0 && value > target * 1.05;
  return (
    <div className="macro">
      <div className="macro-top"><span>{label}</span><span><b>{r(value)}</b> / {r(target)} {unit}</span></div>
      <div className={`bar ${over ? 'over' : ''}`}>
        <span style={{ width: `${pct(value, target)}%`, ...(color && !over ? { background: color } : {}) }} />
      </div>
    </div>
  );
}

export function Macros({ p, c, f, t, short }) {
  return (
    <>
      <MacroBar label="Protein" value={p} target={t.protein} color="var(--protein)" />
      <MacroBar label={short ? 'Karbo' : 'Karbohidrat'} value={c} target={t.carbs} color="var(--carbs)" />
      <MacroBar label="Lemak" value={f} target={t.fat} color="var(--fat)" />
    </>
  );
}

export function DateNav({ value, onChange }) {
  return (
    <div className="date-nav">
      <button className="icon" onClick={() => onChange(shiftDate(value, -1))} aria-label="Hari sebelumnya">‹</button>
      <input type="date" value={value} onChange={e => e.target.value && onChange(e.target.value)} />
      <button className="icon" onClick={() => onChange(shiftDate(value, 1))} aria-label="Hari berikutnya">›</button>
      {value !== today() && <button className="btn sm" onClick={() => onChange(today())}>Hari ini</button>}
    </div>
  );
}

export function Stat({ label, value, unit, foot, footClass = '', valueClass = '', children }) {
  return (
    <div className="stat">
      <div className="label">{label}</div>
      <div className={`value ${valueClass}`}>{value} {unit && <small>{unit}</small>}</div>
      {foot && <div className={`foot ${footClass}`}>{foot}</div>}
      {children}
    </div>
  );
}

// Category filter chips for food lists ('' = all)
export function CategoryChips({ value, onChange, foods }) {
  const counts = foods.reduce((a, f) => ({ ...a, [f.category || 'lainnya']: (a[f.category || 'lainnya'] || 0) + 1 }), {});
  return (
    <div className="chips">
      <button className={!value ? 'active' : ''} onClick={() => onChange('')}>Semua</button>
      {Object.entries(FOOD_CATEGORIES).filter(([k]) => counts[k]).map(([k, l]) => (
        <button key={k} className={value === k ? 'active' : ''} onClick={() => onChange(k)}>{l}</button>
      ))}
    </div>
  );
}

export function Del({ onClick, title = 'Hapus' }) {
  return <button className="del" onClick={onClick} title={title}>×</button>;
}

// ---------- Charts (SVG) ----------
export function BarChart({ week, target }) {
  const W = 520, H = 200, padL = 36, padB = 24, padT = 10;
  const max = Math.max(target * 1.15, ...week.map(w => w.calories), 100);
  const bw = (W - padL) / week.length;
  const y = v => padT + (H - padT - padB) * (1 - v / max);
  const ticks = [0, Math.round(max / 2 / 100) * 100, Math.round(max / 100) * 100];
  const t0 = today();
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Grafik kalori 7 hari">
        {ticks.map(t => (
          <g key={t}>
            <line x1={padL} x2={W} y1={y(t)} y2={y(t)} stroke="var(--line)" />
            <text x={padL - 6} y={y(t) + 4} textAnchor="end">{r(t)}</text>
          </g>
        ))}
        {week.map((w, i) => (
          <g key={w.date}>
            <rect x={padL + i * bw + bw * 0.22} y={y(w.calories)} width={bw * 0.56}
              height={Math.max(0, (H - padT - padB) * (w.calories / max))} rx="4"
              fill={w.calories > target ? 'var(--warn)' : 'var(--accent)'} opacity={w.date === t0 ? 1 : 0.75}>
              <title>{`${fmtDate(w.date, { weekday: 'short', day: 'numeric', month: 'short' })}: ${r(w.calories)} kkal`}</title>
            </rect>
            <text x={padL + i * bw + bw / 2} y={H - 6} textAnchor="middle">{DAYS[parse(w.date).getDay()].slice(0, 3)}</text>
          </g>
        ))}
        <line x1={padL} x2={W} y1={y(target)} y2={y(target)} stroke="var(--muted)" strokeDasharray="4 4" strokeWidth="1.5" />
      </svg>
    </div>
  );
}

export function LineChart({ points, target, height = 240 }) {
  const W = 520, H = height, padL = 36, padB = 24, padT = 12, padR = 10;
  const vals = points.map(p => p.weight).concat(target);
  let min = Math.min(...vals), max = Math.max(...vals);
  const span = Math.max(1, max - min); min -= span * 0.15; max += span * 0.15;
  const x = i => padL + (points.length === 1 ? (W - padL - padR) / 2 : (i / (points.length - 1)) * (W - padL - padR));
  const y = v => padT + (H - padT - padB) * (1 - (v - min) / (max - min));
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.weight).toFixed(1)}`).join(' ');
  const ticks = [min + (max - min) * 0.1, (min + max) / 2, max - (max - min) * 0.1];
  const labelIdx = [...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])];
  const short = { day: 'numeric', month: 'short' };
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Grafik berat badan">
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke="var(--line)" />
            <text x={padL - 6} y={y(t) + 4} textAnchor="end">{r1(t)}</text>
          </g>
        ))}
        <line x1={padL} x2={W - padR} y1={y(target)} y2={y(target)} stroke="var(--muted)" strokeDasharray="4 4" strokeWidth="1.5" />
        <text x={W - padR} y={y(target) - 5} textAnchor="end">target {r1(target)}</text>
        <path d={d} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <circle key={p.date} cx={x(i)} cy={y(p.weight)} r="3.5" fill="var(--surface)" stroke="var(--accent)" strokeWidth="2">
            <title>{`${fmtDate(p.date, short)}: ${r1(p.weight)} kg`}</title>
          </circle>
        ))}
        {labelIdx.map(i => (
          <text key={i} x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}>
            {fmtDate(points[i].date, short)}
          </text>
        ))}
      </svg>
    </div>
  );
}
