'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, today, parse, fmtDate, pct, r, r1, signed, planDetail, goalClass, DAYS, CAT } from '@/lib/client';
import { Stat, Macros, BarChart, LineChart } from '@/components/ui';
import { fmtL } from '@/components/WaterCard';

export default function Dashboard() {
  const [data, setData] = useState(null);

  useEffect(() => {
    const d = today();
    Promise.all([api('/summary?date=' + d), api('/plan'), api('/workout-logs?date=' + d), api('/weights')])
      .then(([sum, plan, logs, weights]) => setData({ d, sum, plan, logs, weights }));
  }, []);

  if (!data) return <p className="muted">Memuat…</p>;

  const { d, sum, plan, logs, weights } = data;
  const t = sum.targets, p = sum.profile;
  const day = sum.week.at(-1);
  const remaining = t.calories - day.calories + day.burned;
  const current = weights.at(-1)?.weight ?? p.start_weight;
  const change = current - p.start_weight;
  const dow = parse(d).getDay();
  const items = plan.filter(i => i.day === dow);
  const doneIds = new Set(logs.map(l => l.plan_item_id));

  return (
    <section>
      <div className="view-head">
        <div>
          <h1>{p.name ? `Halo, ${p.name} 👋` : 'Halo 👋'}</h1>
          <p className="muted">{fmtDate(d)}</p>
        </div>
      </div>

      <div className="stats five">
        <Stat label="Kalori masuk" value={r(day.calories)} unit={`/ ${r(t.calories)}`}>
          <div className={`bar ${day.calories > t.calories ? 'over' : ''}`} style={{ marginTop: 8 }}>
            <span style={{ width: `${pct(day.calories, t.calories)}%` }} />
          </div>
        </Stat>
        <Stat label="Sisa kalori" value={r(remaining)} unit="kkal" valueClass={remaining < 0 ? 'neg' : ''} foot="Target − masuk + terbakar" />
        <Stat label="Terbakar (latihan)" value={r(day.burned)} unit="kkal" foot={`${sum.workoutDaysLast7} hari latihan dalam 7 hari`} />
        <Stat label="Air minum" value={fmtL(day.water)} unit={`/ ${fmtL(t.water)}`}>
          <div className="bar water-bar" style={{ marginTop: 8 }}>
            <span style={{ width: `${pct(day.water, t.water)}%` }} />
          </div>
          <Link href="/calories" className="link small stat-link">+ Catat air</Link>
        </Stat>
        <Stat label="Berat saat ini" value={r1(current)} unit="kg" foot={`${signed(change)} kg dari awal`} footClass={goalClass(change, p)} />
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-head"><h2>Makro hari ini</h2><Link href="/calories" className="link small">Catat makanan →</Link></div>
          <Macros p={day.protein} c={day.carbs} f={day.fat} t={t} />
        </div>
        <div className="card">
          <div className="card-head"><h2>Latihan hari ini</h2><span className="muted small">{DAYS[dow]}</span></div>
          <ul className="list">
            {items.length ? items.map(i => {
              const done = doneIds.has(i.id);
              return (
                <li key={i.id} className={done ? 'done' : ''}>
                  <span className={`check-dot ${done ? 'done' : ''}`}>{done ? '✓' : ''}</span>
                  <div className="grow"><div className="title">{i.name}</div><div className="meta">{planDetail(i)}</div></div>
                  <span className={`tag ${i.category}`}>{CAT[i.category] || i.category}</span>
                </li>
              );
            }) : <li className="empty">Hari istirahat — tidak ada latihan terjadwal.</li>}
          </ul>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-head">
            <h2>Kalori 7 hari</h2>
            <span className="legend"><i className="sw sw-accent" />Masuk <i className="sw sw-line" />Target</span>
          </div>
          <BarChart week={sum.week} target={t.calories} />
        </div>
        <div className="card">
          <div className="card-head"><h2>Progres berat</h2></div>
          <GoalBlock p={p} current={current} weights={weights} />
        </div>
      </div>
    </section>
  );
}

function GoalBlock({ p, current, weights }) {
  const total = p.target_weight - p.start_weight;
  const progress = total === 0 ? 100 : Math.max(0, Math.min(100, ((current - p.start_weight) / total) * 100));
  const left = p.target_weight - current;
  return (
    <>
      <div className="macro-top"><span>Menuju target</span><b>{r(progress)}%</b></div>
      <div className="bar"><span style={{ width: `${progress}%` }} /></div>
      <div className="goal-nums"><span>Awal {r1(p.start_weight)} kg</span><span>Target {r1(p.target_weight)} kg</span></div>
      <div className="kv">
        <span className="k">Sisa</span>
        <span className="v">{r1(Math.abs(left))} kg {left < 0 ? 'lagi turun' : left > 0 ? 'lagi naik' : '— tercapai 🎉'}</span>
      </div>
      {weights.length > 1
        ? <LineChart points={weights.slice(-30)} target={p.target_weight} height={140} />
        : <p className="muted small">Catat berat badan di menu <Link href="/progress" className="link">Progres</Link> untuk melihat grafik.</p>}
    </>
  );
}
