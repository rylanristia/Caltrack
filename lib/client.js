// Shared browser-side helpers
export const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
export const MEALS = { breakfast: 'Sarapan', lunch: 'Makan siang', dinner: 'Makan malam', snack: 'Camilan' };
export const CAT = { strength: 'Strength', cardio: 'Cardio', mobility: 'Mobility' };

const pad = n => String(n).padStart(2, '0');
export const toISO = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => toISO(new Date());
export const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const shiftDate = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return toISO(d); };
export const fmtDate = (s, opt = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) =>
  parse(s).toLocaleDateString('id-ID', opt);

export const r = n => Math.round(n ?? 0).toLocaleString('id-ID');
export const r1 = n => (Math.round((n ?? 0) * 10) / 10).toLocaleString('id-ID');
export const pct = (v, t) => (t > 0 ? Math.min(100, (v / t) * 100) : 0);
export const signed = (n, f = r1) => (n > 0 ? '+' : '') + f(n);
export const formData = form => Object.fromEntries(new FormData(form).entries());

export async function api(path, opts = {}) {
  const res = await fetch('/api' + path, {
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    // Session expired or logged out in another tab → back to login, then return here
    window.location.assign('/login?next=' + encodeURIComponent(location.pathname + location.search));
    throw new Error(data.error);
  }
  if (!res.ok) {
    window.dispatchEvent(new CustomEvent('toast', { detail: data.error || 'Terjadi kesalahan' }));
    throw new Error(data.error);
  }
  return data;
}

export const toast = msg => window.dispatchEvent(new CustomEvent('toast', { detail: msg }));

export function planDetail(i) {
  const parts = [];
  if (i.sets) parts.push(`${i.sets} set`);
  if (i.reps) parts.push(`${i.reps} reps`);
  if (i.duration_min) parts.push(`${r(i.duration_min)} menit`);
  if (i.notes) parts.push(i.notes);
  return parts.join(' · ') || '—';
}

// Green when moving toward the target weight, orange when moving away
export function goalClass(change, p) {
  if (!change) return '';
  const wantDown = p.target_weight < p.start_weight;
  return (wantDown ? change < 0 : change > 0) ? 'pos' : 'neg';
}

// BMI categories per WHO Asia-Pacific (2000), recommended for Asian populations
// incl. Indonesia: health risk rises at lower BMI than the international cut-offs.
export const BMI_NORMAL = [18.5, 22.9];
export function bmiCategory(b) {
  if (b < 18.5) return { label: 'Kurus', cls: 'neg' };
  if (b < 23) return { label: 'Normal', cls: 'pos' };
  if (b < 25) return { label: 'Kelebihan bobot', cls: 'neg' };
  if (b < 30) return { label: 'Obesitas I', cls: 'neg' };
  return { label: 'Obesitas II', cls: 'neg' };
}
export const bmiLabel = b => bmiCategory(b).label;

// Healthy weight range (kg) for a height in cm
export const healthyRange = heightCm => BMI_NORMAL.map(x => x * (heightCm / 100) ** 2);

// Rough kcal estimate used to prefill the workout log
export const estimateBurn = i => Math.round(
  i.category === 'cardio' ? (i.duration_min || 30) * 8 :
  i.category === 'mobility' ? (i.duration_min || 15) * 3 :
  (i.sets || 3) * 7 + (i.duration_min || 0) * 5);

export { FOOD_CATEGORIES } from './seed-foods';

// "100 g" → { ref: 100, unit: 'g' }, "1 butir" → { ref: 1, unit: 'butir' }
export function parseServing(s = '') {
  const m = String(s).trim().match(/^([\d.,]+)\s*(.*)$/);
  if (!m) return { ref: 1, unit: String(s).trim() || 'porsi' };
  return { ref: +m[1].replace(',', '.') || 1, unit: m[2].trim() || 'porsi' };
}

// Convert between an amount in the serving's unit (e.g. 150 g) and qty (servings)
export const amountToQty = (amount, serving) => +amount / parseServing(serving).ref;
export const qtyToAmount = (qty, serving) => Math.round(qty * parseServing(serving).ref * 100) / 100;
export const fmtAmount = (qty, serving) => `${r1(qtyToAmount(qty, serving))} ${parseServing(serving).unit}`;
