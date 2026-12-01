'use client';
import { Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import MealsView from '@/components/MealsView';
import FoodsView from '@/components/FoodsView';

const TABS = {
  meals: ['Meal', 'Gabungkan beberapa bahan makanan menjadi satu meal, lalu catat sekali klik.'],
  presets: ['Preset makanan', 'Daftar bahan & makanan yang bisa dicatat cepat atau digabung jadi meal.'],
};

function FoodPage() {
  const params = useSearchParams();
  const router = useRouter();
  const tab = TABS[params.get('tab')] ? params.get('tab') : 'meals';

  return (
    <section>
      <div className="view-head">
        <div>
          <h1>Food</h1>
          <p className="muted">{TABS[tab][1]}</p>
        </div>
        <div className="segmented" role="tablist">
          {Object.entries(TABS).map(([k, [label]]) => (
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'active' : ''}
              onClick={() => router.replace(`/food?tab=${k}`, { scroll: false })}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {tab === 'meals' ? <MealsView /> : <FoodsView focusNew={params.has('new')} />}
    </section>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<p className="muted">Memuat…</p>}>
      <FoodPage />
    </Suspense>
  );
}
