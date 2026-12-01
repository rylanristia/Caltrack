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

## Deploy ke Fly.io

Pakai `Dockerfile` + `fly.toml`. Database SQLite disimpan di **Fly Volume** `/data`
(env `DB_PATH=/data/caltrack.db`), jadi aman saat deploy/restart. Jalankan 1 mesin saja.

```bash
fly launch --no-deploy --copy-config        # buat app (ganti nama kalau "caltrack" sudah dipakai)
fly volumes create caltrack_data --region sin --size 1
fly deploy --ha=false
```

Deploy otomatis lewat GitHub: setiap push ke `main` menjalankan `.github/workflows/fly-deploy.yml`
(butuh secret repo `FLY_API_TOKEN` dari `fly tokens create deploy`).

## Struktur

- `app/` — halaman: Dashboard, Kalori, Latihan, Progres, Profil
- `app/api/` — Route Handlers (REST) ke SQLite
- `lib/db.js` — skema & seed database
- `lib/server.js` — helper query + perhitungan target (Mifflin-St Jeor)
- `lib/client.js`, `components/ui.js` — helper & komponen UI (termasuk grafik SVG)
