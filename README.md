# Finance – správa osobních financí

Mobilní webová aplikace (PWA) v češtině: příjmy, výdaje, účty, převody, opakované platby, kategorie, přehled a import/export CSV. Vše běží **zdarma** na Supabase (Free) a Vercelu (Hobby).

**Stav:** Fáze 1 (MVP) hotová. Rozhodnutí a výchozí řešení jsou v [`DECISIONS.md`](DECISIONS.md).

## Technologie

Next.js 15 (App Router) · TypeScript · Tailwind CSS 4 · Supabase (PostgreSQL, Auth, RLS) · Recharts · Zod · Vitest

## Struktura

```
src/
  app/(auth)/          přihlášení, registrace
  app/onboarding/      první spuštění
  app/(app)/           aplikace se spodní navigací (přehled, transakce, účty, …)
  app/api/export/      export CSV
  actions/             Server Actions (zápisy do DB)
  components/          sdílené komponenty
  lib/domain/          čisté výpočty + testy (peníze, data, zůstatky, opakování, CSV)
  lib/validation/      Zod schémata
  lib/supabase/        klienti Supabase
supabase/migrations/   SQL schéma s RLS
public/                manifest, ikony, service worker
```

## Lokální spuštění

Potřebuješ Node.js 20+ a Supabase projekt (viz krok 1 níže).

```bash
npm install
```

```bash
cp .env.example .env.local
```

Doplň do `.env.local` URL a anon klíč (krok 2), pak:

```bash
npm run dev
```

Aplikace poběží na http://localhost:3000.

Kontroly:

```bash
npm test
```

```bash
npm run typecheck
```

---

## Nasazení zdarma – krok za krokem

### 1. Supabase projekt a migrace

1. Zaregistruj se na [supabase.com](https://supabase.com) a vytvoř **New project** (tarif Free). Region vyber nejbližší, např. *Central EU (Frankfurt)*.
2. Otevři **SQL Editor → New query**, vlož celý obsah souboru [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) a klikni **Run**. Vytvoří tabulky, RLS politiky, výchozí kategorie a funkci pro smazání účtu. Skript jde bezpečně spustit opakovaně.
3. **Authentication → URL Configuration:**
   - *Site URL*: adresa aplikace (lokálně `http://localhost:3000`, později adresa z Vercelu).
   - *Redirect URLs*: přidej `http://localhost:3000/auth/confirm` a `https://TVOJE-APP.vercel.app/auth/confirm`.
4. *(Volitelně)* **Authentication → Providers → Email**: pro rychlé testování můžeš vypnout *Confirm email*. Uživatel se pak přihlásí hned po registraci.

> Free tarif projekt po týdnu bez aktivity uspí. Probudíš ho v dashboardu Supabase tlačítkem **Restore project**; data zůstanou.

### 2. Proměnné prostředí

V Supabase otevři **Project Settings → API** a zkopíruj:

| Proměnná | Kde ji najdeš |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Project API keys → `anon` `public` |

Lokálně je vlož do `.env.local` (šablona je v `.env.example`). Klíč `service_role` **nikdy** nepoužívej – aplikace ho nepotřebuje.

### 3. Nahrání na GitHub

```bash
git add . && git commit -m "Finance app"
```

```bash
git push origin main
```

(`.env.local` je v `.gitignore`, klíče se na GitHub nedostanou.)

### 4. Vercel (Hobby)

1. Přihlas se na [vercel.com](https://vercel.com) přes GitHub (tarif Hobby je zdarma pro osobní, nekomerční použití).
2. **Add New → Project** → vyber repozitář → framework se rozpozná sám (Next.js).
3. V **Environment Variables** přidej obě proměnné z kroku 2.
4. **Deploy.** Po nasazení zkopíruj adresu (např. `https://finance-xyz.vercel.app`) a doplň ji v Supabase jako *Site URL* a *Redirect URL* (krok 1.3).

Každý další `git push` do hlavní větve se nasadí automaticky.

### 5. Instalace na telefon (PWA)

- **Android (Chrome):** otevři adresu aplikace → menu ⋮ → **Přidat na plochu / Instalovat aplikaci**.
- **iPhone (Safari):** otevři adresu → tlačítko Sdílet → **Přidat na plochu**.

Aplikace se pak spouští na celou obrazovku jako běžná aplikace, bez App Storu i Google Play.

---

## Co umí Fáze 1

- Registrace a přihlášení e-mailem, data oddělená přes RLS
- Onboarding: měna, první účet s počátečním zůstatkem, volitelně měsíční příjem a rozpočet
- Účty (běžný, hotovost, spořicí, kreditní karta), zůstatky, celkový zůstatek, archivace
- Transakce: výdaj / příjem / převod, rychlé přidání přes „+“, úprava, duplikace, smazání se „Zpět“
- Opakované transakce (denně / týdně / měsíčně / ročně), automatický zápis, pozastavení
- Výchozí kategorie s podkategoriemi, vlastní kategorie s ikonou a barvou
- Přehled: příjmy, výdaje, zbývá, graf podle kategorií, srovnání s minulým měsícem, poslední transakce
- Seznam transakcí po dnech, filtry (období, kategorie, účet, typ, částka), hledání v poznámkách
- Import CSV z banky s mapováním sloupců a ochranou proti duplicitám, export všech dat do CSV
- Tmavý režim, „skrýt částky“, smazání účtu a všech dat, instalace jako PWA

## Placené funkce (Fáze 3)

Funkce vyžadující placené API (AI asistent, napojení na banku, AI OCR) jsou vypnuté, dokud nenastavíš příslušný klíč (`AI_API_KEY`, `BANK_AGGREGATOR_SECRET`) – viz `src/lib/features.ts`.
