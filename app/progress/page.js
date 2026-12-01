'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, toast, today, parse, fmtDate, formData, r1, signed, goalClass, bmiCategory, healthyRange } from '@/lib/client';
import { Stat, LineChart, Del, Modal, ModalActions } from '@/components/ui';

const DAY_MS = 864e5;

export default function Progress() {
  const [data, setData] = useState(null);
  const [modal, setModal] = useState(null); // null | { date, weight? }

  const load = useCallback(async () => {
    const [weights, prof] = await Promise.all([api('/weights'), api('/profile')]);
    setData({ weights, ...prof });
  }, []);

  useEffect(() => { load(); }, [load]);

  if (!data) return <p className="muted">Memuat…</p>;
  const { weights, profile: p, targets } = data;
  const current = weights.at(-1)?.weight ?? p.start_weight;
  const change = current - p.start_weight;

  // Weekly rate over the last ~4 weeks
  let rate = null;
  if (weights.length > 1) {
    const last = weights.at(-1);
    const ref = weights.find(w => parse(last.date) - parse(w.date) <= 28 * DAY_MS) || weights[0];
    const days = (parse(last.date) - parse(ref.date)) / DAY_MS;
    if (days >= 3) rate = ((last.weight - ref.weight) / days) * 7;
  }

  const history = weights.slice().reverse();

  return (
    <section>
      <div className="view-head">
        <h1>Progres Berat Badan</h1>
        <button className="btn primary" onClick={() => setModal({ date: today() })}>+ Catat berat</button>
      </div>

      <div className="stats">
        <Stat label="Berat awal" value={r1(p.start_weight)} unit="kg" />
        <Stat label="Saat ini" value={r1(current)} unit="kg"
          foot={`BMI ${r1(targets.bmi)} · ${bmiCategory(targets.bmi).label} (sehat: ${healthyRange(p.height_cm).map(r1).join('–')} kg)`}
          footClass={bmiCategory(targets.bmi).cls} />
        <Stat label="Perubahan" value={signed(change)} unit="kg" valueClass={goalClass(change, p)} />
        <Stat label="Laju / minggu" value={rate === null ? '—' : signed(rate)} unit="kg" foot="Ideal: 0,25–1 kg / minggu" />
      </div>

      <div className="grid-2 wide-left">
        <div className="card">
          <div className="card-head"><h2>Grafik berat</h2></div>
          {weights.length
            ? <LineChart points={weights} target={p.target_weight} />
            : <p className="empty">Belum ada data. Catat berat pertama Anda.</p>}
        </div>
        <div className="card">
          <div className="card-head"><h2>Riwayat</h2><span className="muted small">{history.length}× timbang</span></div>
          <ul className="list compact">
            {history.length ? history.map((w, i) => {
              const prev = history[i + 1];
              return (
                <li key={w.id}>
                  <div className="grow">{fmtDate(w.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</div>
                  {prev && <span className="meta num">{signed(w.weight - prev.weight)}</span>}
                  <span className="num"><b>{r1(w.weight)} kg</b></span>
                  <button className="btn sm" onClick={() => setModal({ date: w.date, weight: w.weight })}>Edit</button>
                  <Del onClick={async () => { await api('/weights/' + w.id, { method: 'DELETE' }); load(); }} />
                </li>
              );
            }) : <li className="empty">Belum ada. Klik “+ Catat berat”.</li>}
          </ul>
        </div>
      </div>

      <Modal open={!!modal} onClose={() => setModal(null)} size="sm" title={modal?.weight ? 'Edit berat' : 'Catat berat'}>
        {modal && <WeightForm initial={modal} onCancel={() => setModal(null)} onSaved={() => { setModal(null); load(); }} />}
      </Modal>
    </section>
  );
}

function WeightForm({ initial, onCancel, onSaved }) {
  const ref = useRef(null);
  useEffect(() => { ref.current.weight.focus(); ref.current.weight.select(); }, []);

  async function submit(e) {
    e.preventDefault();
    await api('/weights', { method: 'POST', body: formData(e.currentTarget) });
    toast('Berat disimpan');
    onSaved();
  }

  return (
    <form ref={ref} className="form" onSubmit={submit}>
      <div className="row">
        <label>Tanggal<input type="date" name="date" required defaultValue={initial.date} /></label>
        <label>Berat (kg)<input type="number" name="weight" step="0.1" min="20" required defaultValue={initial.weight ?? ''} /></label>
      </div>
      <p className="hint muted small">Timbang pagi hari setelah buang air & sebelum makan agar konsisten. Satu tanggal = satu data (menimpa yang lama).</p>
      <ModalActions onCancel={onCancel} submitLabel="Simpan" />
    </form>
  );
}
