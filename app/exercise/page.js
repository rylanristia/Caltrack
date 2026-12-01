'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, toast, today, parse, fmtDate, formData, r, r1, planDetail, estimateBurn, DAYS, DAY_ORDER, CAT } from '@/lib/client';
import { DateNav, Del, Modal, ModalActions } from '@/components/ui';

export default function Exercise() {
  const [date, setDate] = useState(today);
  const [data, setData] = useState(null);
  const [logModal, setLogModal] = useState(null); // null | { item? }
  const [planModal, setPlanModal] = useState(null); // null | { day }

  const load = useCallback(async () => {
    const [plan, logs] = await Promise.all([api('/plan'), api('/workout-logs?date=' + date)]);
    setData({ plan, logs });
  }, [date]);

  useEffect(() => { load(); }, [load]);

  const del = async (path, msg) => {
    if (msg && !confirm(msg)) return;
    await api(path, { method: 'DELETE' });
    load();
  };

  if (!data) return <p className="muted">Memuat…</p>;
  const { plan, logs } = data;
  const dow = parse(date).getDay();
  const items = plan.filter(i => i.day === dow);
  const doneIds = new Set(logs.map(l => l.plan_item_id));
  const doneCount = items.filter(i => doneIds.has(i.id)).length;
  const totalBurn = logs.reduce((a, l) => a + (l.calories_burned || 0), 0);
  const todayDow = new Date().getDay();

  return (
    <section>
      <div className="view-head">
        <h1>Exercise Plan</h1>
        <div className="btn-row">
          <DateNav value={date} onChange={setDate} />
          <button className="btn primary" onClick={() => setLogModal({})}>+ Catat latihan</button>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-head">
            <h2>Rencana {DAYS[dow]}</h2>
            {items.length > 0 && <span className="muted small">{doneCount}/{items.length} selesai</span>}
          </div>
          <ul className="list">
            {items.length ? items.map(i => {
              const done = doneIds.has(i.id);
              return (
                <li key={i.id} className={done ? 'done' : ''}>
                  <span className={`check-dot ${done ? 'done' : ''}`}>{done ? '✓' : ''}</span>
                  <div className="grow"><div className="title">{i.name}</div><div className="meta">{planDetail(i)}</div></div>
                  <span className={`tag ${i.category}`}>{CAT[i.category] || i.category}</span>
                  {!done && <button className="btn sm" onClick={() => setLogModal({ item: i })}>Catat</button>}
                </li>
              );
            }) : <li className="empty">Hari istirahat. Tambahkan latihan di rencana mingguan di bawah bila perlu.</li>}
          </ul>
        </div>

        <div className="card">
          <div className="card-head">
            <h2>Riwayat latihan</h2>
            <span className="muted small">{fmtDate(date, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
          </div>
          <ul className="list compact">
            {logs.length ? (
              <>
                {logs.map(l => {
                  const parts = [];
                  if (l.sets) parts.push(`${l.sets}×${l.reps || '-'}`);
                  if (l.weight_kg) parts.push(`${r1(l.weight_kg)} kg`);
                  if (l.duration_min) parts.push(`${r(l.duration_min)} mnt`);
                  return (
                    <li key={l.id}>
                      <div className="grow"><div className="title">{l.name}</div><div className="meta">{parts.join(' · ') || '—'}</div></div>
                      <span className="num">{r(l.calories_burned)} kkal</span>
                      <Del onClick={() => del('/workout-logs/' + l.id)} />
                    </li>
                  );
                })}
                <li><div className="grow muted">Total terbakar</div><span className="num"><b>{r(totalBurn)} kkal</b></span><span style={{ width: 28 }} /></li>
              </>
            ) : <li className="empty">Belum ada latihan tercatat. Klik “Catat” di rencana atau “+ Catat latihan”.</li>}
          </ul>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <h2>Rencana mingguan</h2>
          <button className="btn sm" onClick={() => setPlanModal({ day: todayDow })}>+ Tambah ke rencana</button>
        </div>
        <div className="week">
          {DAY_ORDER.map(d => {
            const list = plan.filter(i => i.day === d);
            return (
              <div key={d} className={`day-col ${d === todayDow ? 'today' : ''}`}>
                <h4>
                  <span>{DAYS[d]}</span>
                  <button className="slot-add" onClick={() => setPlanModal({ day: d })} aria-label={`Tambah latihan hari ${DAYS[d]}`}>+</button>
                </h4>
                {list.length ? list.map(i => (
                  <div key={i.id} className="plan-chip">
                    <div className="n">{i.name}</div>
                    <div className="d">{planDetail(i)}</div>
                    <Del onClick={() => del('/plan/' + i.id, 'Hapus latihan dari rencana?')} />
                  </div>
                )) : <div className="rest">Istirahat</div>}
              </div>
            );
          })}
        </div>
      </div>

      <Modal open={!!logModal} onClose={() => setLogModal(null)} title="Catat latihan" subtitle={fmtDate(date)}>
        {logModal && (
          <WorkoutForm item={logModal.item} date={date} onCancel={() => setLogModal(null)}
            onSaved={() => { setLogModal(null); load(); }} />
        )}
      </Modal>

      <Modal open={!!planModal} onClose={() => setPlanModal(null)} title="Tambah ke rencana mingguan">
        {planModal && (
          <PlanForm day={planModal.day} onCancel={() => setPlanModal(null)}
            onSaved={() => { setPlanModal(null); load(); }} />
        )}
      </Modal>
    </section>
  );
}

function WorkoutForm({ item, date, onCancel, onSaved }) {
  const ref = useRef(null);
  useEffect(() => {
    const f = ref.current;
    (item ? (item.category === 'strength' ? f.weight_kg : f.duration_min) : f.name).focus();
  }, [item]);

  async function submit(e) {
    e.preventDefault();
    await api('/workout-logs', { method: 'POST', body: { ...formData(e.currentTarget), date } });
    toast('Latihan dicatat');
    onSaved();
  }

  return (
    <form ref={ref} className="form" onSubmit={submit}>
      <input type="hidden" name="plan_item_id" defaultValue={item?.id ?? ''} />
      <label>Nama latihan<input name="name" required defaultValue={item?.name} /></label>
      <div className="row">
        <label>Set<input name="sets" type="number" min="0" defaultValue={item?.sets ?? ''} /></label>
        <label>Repetisi<input name="reps" defaultValue={item?.reps ?? ''} /></label>
        <label>Beban (kg)<input name="weight_kg" type="number" step="any" min="0" /></label>
      </div>
      <div className="row">
        <label>Durasi (menit)<input name="duration_min" type="number" step="any" min="0" defaultValue={item?.duration_min ?? ''} /></label>
        <label>Kalori terbakar<input name="calories_burned" type="number" step="any" min="0" defaultValue={item ? estimateBurn(item) : 0} /></label>
      </div>
      {item && <p className="hint muted small">Kalori terbakar diisi perkiraan; sesuaikan bila punya angka dari jam tangan/alat.</p>}
      <ModalActions onCancel={onCancel} submitLabel="Simpan" />
    </form>
  );
}

function PlanForm({ day, onCancel, onSaved }) {
  const ref = useRef(null);
  const [cat, setCat] = useState('strength');
  useEffect(() => { ref.current.name.focus(); }, []);

  async function submit(e) {
    e.preventDefault();
    await api('/plan', { method: 'POST', body: formData(e.currentTarget) });
    toast('Ditambahkan ke rencana');
    onSaved();
  }

  return (
    <form ref={ref} className="form" onSubmit={submit}>
      <div className="row">
        <label>Hari
          <select name="day" defaultValue={String(day)}>
            {DAY_ORDER.map(d => <option key={d} value={d}>{DAYS[d]}</option>)}
          </select>
        </label>
        <label>Kategori
          <select name="category" value={cat} onChange={e => setCat(e.target.value)}>
            {Object.entries(CAT).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
      </div>
      <label>Nama latihan<input name="name" required placeholder={cat === 'strength' ? 'mis. Bench Press' : cat === 'cardio' ? 'mis. Jogging' : 'mis. Yoga'} /></label>
      <div className="row">
        <label>Set<input name="sets" type="number" min="0" /></label>
        <label>Repetisi<input name="reps" placeholder="mis. 8-10" /></label>
        <label>Durasi (menit)<input name="duration_min" type="number" min="0" /></label>
      </div>
      <label>Catatan<input name="notes" placeholder="opsional" /></label>
      <ModalActions onCancel={onCancel} submitLabel="Tambah" />
    </form>
  );
}
