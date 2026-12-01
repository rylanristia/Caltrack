'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, toast, today, parse, fmtDate, formData, r, r1, planDetail, DAYS, DAY_ORDER, CAT } from '@/lib/client';
import { ACTIVITIES, ACTIVITY, SET_MINUTES, guessActivity, estimateWorkout } from '@/lib/exercise';
import { DateNav, Del, Modal, ModalActions } from '@/components/ui';

export default function Exercise() {
  const [date, setDate] = useState(today);
  const [data, setData] = useState(null);
  const [logModal, setLogModal] = useState(null); // null | { item? }
  const [planModal, setPlanModal] = useState(null); // null | { day }

  const load = useCallback(async () => {
    const [plan, logs, prof] = await Promise.all([api('/plan'), api('/workout-logs?date=' + date), api('/profile')]);
    setData({ plan, logs, weight: prof.targets?.weight ?? prof.profile.start_weight ?? 0 });
  }, [date]);

  useEffect(() => { load(); }, [load]);

  const del = async (path, msg) => {
    if (msg && !confirm(msg)) return;
    await api(path, { method: 'DELETE' });
    load();
  };

  if (!data) return <p className="muted">Memuat…</p>;
  const { plan, logs, weight } = data;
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
                  if (l.met) parts.push(`MET ${l.met}`);
                  return (
                    <li key={l.id}>
                      <div className="grow"><div className="title">{l.name}</div><div className="meta">{parts.join(' · ') || '—'}</div></div>
                      <span className="num" title={l.burn_auto ? 'Dihitung otomatis (MET)' : 'Diisi manual'}>{l.burn_auto ? '≈ ' : ''}{r(l.calories_burned)} kkal</span>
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
          <WorkoutForm item={logModal.item} date={date} weight={weight} onCancel={() => setLogModal(null)}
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

function WorkoutForm({ item, date, weight, onCancel, onSaved }) {
  const ref = useRef(null);
  const [f, setF] = useState({
    name: item?.name ?? '', activity: '', sets: item?.sets ?? '', reps: item?.reps ?? '',
    weight_kg: '', duration_min: item?.duration_min ?? '', calories_burned: '',
  });
  const set = k => e => setF(v => ({ ...v, [k]: e.target.value }));
  const guess = guessActivity(f.name, item?.category);
  const est = estimateWorkout({ ...f, category: item?.category, activity: f.activity || guess }, weight);
  const manual = f.calories_burned !== '';

  useEffect(() => {
    const el = ref.current;
    (item ? (item.category === 'strength' ? el.weight_kg : el.duration_min) : el.name).focus();
  }, [item]);

  async function submit(e) {
    e.preventDefault();
    const res = await api('/workout-logs', {
      method: 'POST',
      body: { ...f, activity: f.activity || guess, plan_item_id: item?.id ?? '', date, category: item?.category },
    });
    toast(`Latihan dicatat · ${r(res.calories_burned)} kkal${res.auto ? ' (otomatis)' : ''}`);
    onSaved();
  }

  return (
    <form ref={ref} className="form" onSubmit={submit}>
      <label>Nama latihan<input name="name" required value={f.name} onChange={set('name')} placeholder="mis. Jogging, Bench Press, Futsal" /></label>
      <label>Jenis aktivitas
        <select name="activity" value={f.activity} onChange={set('activity')}>
          <option value="">Otomatis: {ACTIVITY[guess].label} (MET {ACTIVITY[guess].met})</option>
          {Object.entries(CAT).map(([c, label]) => (
            <optgroup key={c} label={label}>
              {ACTIVITIES.filter(a => a[3] === c).map(([k, l, m]) => <option key={k} value={k}>{l} · MET {m}</option>)}
            </optgroup>
          ))}
        </select>
      </label>
      <div className="row">
        <label>Set<input name="sets" type="number" min="0" max="100" value={f.sets} onChange={set('sets')} /></label>
        <label>Repetisi<input name="reps" value={f.reps} onChange={set('reps')} /></label>
        <label>Beban (kg)<input name="weight_kg" type="number" step="any" min="0" value={f.weight_kg} onChange={set('weight_kg')} /></label>
      </div>
      <div className="row">
        <label>Durasi (menit)<input name="duration_min" type="number" step="any" min="0" max="1440" value={f.duration_min} onChange={set('duration_min')} /></label>
        <label>Kalori terbakar
          <input name="calories_burned" type="number" step="any" min="0" max="5000" value={f.calories_burned} onChange={set('calories_burned')}
            placeholder={est.minutes ? `${est.kcal} (otomatis)` : 'otomatis'} />
        </label>
      </div>

      <div className={`burn-est ${manual ? 'off' : ''}`}>
        {est.minutes ? (
          <>
            <div className="burn-big"><b>≈ {r(est.kcal)}</b> kkal{manual && <span className="muted small"> · diganti angka manual</span>}</div>
            <div className="muted small">
              MET {est.met} × {r1(weight)} kg × {r1(est.minutes)} mnt
              {est.fromSets && ` (${f.sets} set × ${SET_MINUTES} mnt termasuk istirahat)`}
            </div>
          </>
        ) : (
          <div className="muted small">Isi <b>durasi</b>{ACTIVITY[est.key].category === 'strength' ? ' atau jumlah set' : ''} supaya kalori terbakar bisa dihitung otomatis.</div>
        )}
      </div>
      <p className="hint muted small">Kosongkan “Kalori terbakar” untuk dihitung otomatis dari berat badan terakhir kamu. Isi manual kalau punya angka dari smartwatch.</p>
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
