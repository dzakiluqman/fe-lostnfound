# FE-LostNFound — Client v0.4 (Pos Satpam & Admin Dashboard)

Frontend web dashboard untuk Sistem Informasi Terpadu **Lost & Found (`lostnfound`)** menggunakan **React + Vite + TypeScript + Tailwind CSS**, terhubung langsung ke backend ElysiaJS + Neon PostgreSQL (`https://api-lnf.vercel.app`).

## Arsitektur Berlapis

```text
src/
├── core/                  # Env, typed ApiException, localStorage wrappers, ApiClient
├── data/                  # Repositories (Auth, Items, Security, Claims, Admin) & SyncService
├── state/                 # AuthContext, NetworkSyncContext, ToastContext, useAsyncResource
└── ui/                    # Liquid Glass components, pages, dan formatter
tests/
└── api.integration.test.ts  # 13 skenario uji integrasi terhadap live API
```

Aliran ketergantungan searah: **UI (`src/ui/`) → State (`src/state/`) → Repository/Sync (`src/data/`) → Core (`src/core/`)**. Komponen UI tidak memanggil `fetch` secara langsung.

## Menjalankan Aplikasi

```bash
cp .env.example .env
npm install
npm run dev
```

## Typecheck, Build, & Uji Integrasi

```bash
npm run typecheck
npm run build
npm run test:integration
```
