# CalTrack — Body Transformation

Exercise plan + calorie tracker. Next.js (App Router) + SQLite (`node:sqlite` bawaan Node, tanpa native module).

## Menjalankan

```bash
npm install
npm run dev        # http://localhost:3000
# atau produksi:
npm run build && npm start
```

Butuh Node.js ≥ 22.13. Database `caltrack.db` otomatis dibuat di root project saat request pertama
(berisi contoh daftar makanan & rencana latihan mingguan). Ganti lokasinya dengan env `DB_PATH`.

Akun pertama yang mendaftar otomatis jadi **admin** (halaman `/admin`).

## Deploy ke Render

Pakai `render.yaml` (New → Blueprint). Butuh instance berbayar karena SQLite perlu
**Persistent Disk** (di-mount ke `/var/data`, env `DB_PATH=/var/data/caltrack.db`).
Di plan Free, disk tidak tersedia dan database akan hilang setiap deploy/restart.

## Struktur

- `app/` — halaman: Dashboard, Kalori, Latihan, Progres, Profil
- `app/api/` — Route Handlers (REST) ke SQLite
- `lib/db.js` — skema & seed database
- `lib/server.js` — helper query + perhitungan target (Mifflin-St Jeor)
- `lib/client.js`, `components/ui.js` — helper & komponen UI (termasuk grafik SVG)
