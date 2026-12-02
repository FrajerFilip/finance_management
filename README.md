# Finance – správa osobních financí

Mobilní webová aplikace (PWA) v češtině: příjmy, výdaje, účty, převody, opakované platby, kategorie, přehled a import/export CSV. Vše běží **zdarma**.

Aplikace má dva režimy:

| | **Bez serveru** (výchozí) | **Cloud** (volitelný) |
| --- | --- | --- |
| Kde jsou data | v prohlížeči zařízení (IndexedDB) | Supabase (Free) |
| Účet / přihlášení | ne | e-mail + heslo |
| Více zařízení | ne (přenos přes zálohu) | ano, synchronizace |
| Offline | ano | jen zobrazení stránek |
| Co je potřeba nastavit | nic | Supabase projekt + 2 klíče |

Začni bez serveru. Cloud jde zapnout kdykoli později a data z telefonu se do něj přenesou (viz níže).

**Stav:** Fáze 1, 2 a 3 hotové (AI asistent a napojení na banku jsou jen připravené – vyžadují placené služby). Rozhodnutí jsou v [`DECISIONS.md`](DECISIONS.md).

## Technologie

Next.js 15 (statický export) · TypeScript · Tailwind CSS 4 · IndexedDB / Supabase (PostgreSQL, Auth, RLS) · Recharts · Zod · Vitest

## Struktura

```
src/
  app/(app)/           aplikace se spodní navigací (přehled, transakce, účty, …)
  app/(auth)/          přihlášení, registrace (jen cloudový režim)
  app/onboarding/      první spuštění
  lib/store/           úložiště: repo.ts (rozhraní), local.ts (IndexedDB), cloud.ts (Supabase)
  lib/domain/          čisté výpočty + testy (peníze, data, zůstatky, opakování, CSV,
                       rozpočty, cíle, analýzy, pravidla)
  lib/lock.ts          zámek aplikace (PIN, WebAuthn)
  lib/actions.ts       zpracování formulářů (validace Zod → úložiště)
  components/          sdílené komponenty
supabase/migrations/   SQL schéma s RLS (jen pro cloudový režim)
public/                manifest, ikony, service worker
```

## Lokální spuštění

Potřebuješ Node.js 20+.

```bash
npm install
```

```bash
npm run dev
```

Aplikace poběží na http://localhost:3000 – bez jakéhokoli nastavení, data se ukládají v prohlížeči.

Kontroly:

```bash
npm test
```

```bash
npm run typecheck
```

Produkční build (statické soubory ve složce `out/`):

```bash
npm run build
```

---

## Nasazení zdarma (režim bez serveru)

### 1. Nahrání na GitHub

```bash
git push origin main
```

### 2. Vercel (Hobby)

1. Přihlas se na [vercel.com](https://vercel.com) přes GitHub (Hobby je zdarma pro osobní, nekomerční použití).
2. **Add New → Project** → vyber repozitář → framework se rozpozná sám (Next.js).
3. **Deploy.** Nic dalšího nastavovat nemusíš.

Každý další `git push` se nasadí automaticky. Protože je výsledek jen sada statických souborů (`out/`), jde použít i Netlify, Cloudflare Pages nebo GitHub Pages.

### 3. Instalace na telefon (PWA)

- **Android (Chrome):** otevři adresu aplikace → menu ⋮ → **Přidat na plochu / Instalovat aplikaci**.
- **iPhone (Safari):** otevři adresu → tlačítko Sdílet → **Přidat na plochu**.

Aplikace se spouští na celou obrazovku a funguje i bez internetu.

### ⚠️ Zálohy

V režimu bez serveru jsou data **jen v tom jednom prohlížeči**. Smazání dat prohlížeče, odinstalace aplikace nebo ztráta telefonu = ztráta dat. Proto:

- Pravidelně stahuj zálohu: **Více → Záloha a export → Stáhnout zálohu** (soubor `.json`). Aplikace ti to po 14 dnech připomene.
- Zálohu obnovíš tamtéž tlačítkem **Obnovit** – i na jiném zařízení.
- Na iPhonu může Safari data webu smazat, pokud aplikaci několik týdnů neotevřeš. Aplikace přidaná na plochu je chráněná lépe, ale zálohy jsou jistota.

---

## Zapnutí cloudu později (Supabase)

Až budeš chtít synchronizaci mezi zařízeními:

### 1. Supabase projekt a migrace

1. Na [supabase.com](https://supabase.com) vytvoř **New project** (tarif Free, region např. *Central EU (Frankfurt)*).
2. **SQL Editor → New query** → vlož obsah [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) → **Run**. Pak stejně postupně [`0002_phase2.sql`](supabase/migrations/0002_phase2.sql), [`0003_phase3.sql`](supabase/migrations/0003_phase3.sql) a [`0004_household.sql`](supabase/migrations/0004_household.sql) – vždy v tomto pořadí. Vytvoří tabulky, RLS politiky a výchozí kategorie. Skripty jde spustit opakovaně.
3. **Authentication → URL Configuration:** *Site URL* = adresa aplikace; do *Redirect URLs* přidej `https://TVOJE-APP.vercel.app/auth/confirm/` (a `http://localhost:3000/auth/confirm/` pro vývoj).

> Free projekt se po týdnu nečinnosti uspí. Probudíš ho v dashboardu Supabase tlačítkem **Restore project**; data zůstanou.

### 2. Klíče

V Supabase **Project Settings → API** zkopíruj *Project URL* a klíč `anon` `public` a nastav je:

- lokálně v `.env.local` (šablona `.env.example`),
- na Vercelu v **Settings → Environment Variables**, pak **Redeploy**.

| Proměnná | Hodnota |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon public klíč |

Anon klíč je veřejný (data chrání RLS politiky). Klíč `service_role` **nikdy** nepoužívej.

### 3. (Volitelně) Automatické kurzy ČNB

ČNB nedovoluje stahovat kurzy přímo z prohlížeče, proto je v projektu malá serverová funkce (zdarma ve Free tarifu). Nainstaluj [Supabase CLI](https://supabase.com/docs/guides/cli) a spusť:

```bash
supabase login
```

```bash
supabase functions deploy cnb-rates --no-verify-jwt --project-ref TVUJ_PROJECT_REF
```

Bez ní jdou kurzy zadat ručně (Více → Kurzy měn).

### 4. Přenos dat z telefonu

Otevři novou verzi aplikace na zařízení, kde máš data → zaregistruj se → **Více → Nastavení → Data z tohoto zařízení → Přenést do cloudu**. Přenos jde jen do prázdného cloudového účtu; kopie v prohlížeči zůstane jako záloha.

---

## Co umí Fáze 1

- Onboarding: měna, první účet s počátečním zůstatkem, volitelně měsíční příjem a rozpočet
- Účty (běžný, hotovost, spořicí, kreditní karta), zůstatky, celkový zůstatek, archivace
- Transakce: výdaj / příjem / převod, rychlé přidání přes „+“, úprava, duplikace, smazání se „Zpět“
- Opakované transakce (denně / týdně / měsíčně / ročně), automatický zápis, pozastavení
- Výchozí kategorie s podkategoriemi, vlastní kategorie s ikonou a barvou
- Přehled: příjmy, výdaje, zbývá, graf podle kategorií, srovnání s minulým měsícem, poslední transakce
- Seznam transakcí po dnech, filtry (období, kategorie, účet, typ, částka), hledání v poznámkách
- Import CSV z banky s mapováním sloupců a ochranou proti duplicitám, export do CSV
- Záloha a obnova (JSON), offline režim, tmavý režim, „skrýt částky“, smazání všech dat
- Volitelně cloud: registrace, RLS, synchronizace, přenos lokálních dat

## Co umí Fáze 2

- **Rozpočty:** měsíční limit pro kategorie, progress bary (zelená < 80 %, oranžová 80–100 %, červená > 100 %), upozornění při 80 % a 100 % na přehledu i v Rozpočtech, **bezpečná denní útrata**, přepínání měsíců
- **Spořicí cíle:** název, cílová částka, termín, ikona a barva; vklady i výběry, progress a doporučená měsíční úložka
- **Předplatné:** všechny pravidelné výdaje s měsíčním a ročním součtem
- **Analýzy:** příjmy a výdaje za 12 měsíců (graf i tabulka), míra úspor, průměrná měsíční útrata po kategoriích, největší výdaje za zvolené období, kalendář s intenzitou útrat
- **Automatická kategorizace:** pravidla podle textu popisu; po ručním přeřazení transakce aplikace pravidlo sama nabídne; používají se i při importu z banky
- **Zámek aplikace:** PIN a volitelně otisk prstu / Face ID (WebAuthn), automatické zamčení po návratu z pozadí

## Co umí Fáze 3

- **Dluhy a půjčky:** kdo dluží tobě a komu ty, splátky, splatnost, upozornění po splatnosti
- **Dělení útrat:** skupiny (spolubydlení, chata…), rovným dílem nebo přesnými částkami, kdo komu kolik dluží, vyrovnání
- **Režim podnikání (OSVČ):** firemní transakce, štítky, roční přehled, srovnání s paušálními výdaji, CSV pro daňové přiznání
- **Měsíc v číslech:** shrnutí měsíce jako obrázek ke sdílení (i bez částek)
- **Gamifikace:** série dní bez zbytečných útrat, odznaky
- **Skenování účtenek:** fotka → rozpoznání textu přímo v telefonu (Tesseract.js) → předvyplněná částka, datum a obchod
- **Více měn:** účty v cizí měně, převody mezi měnami, přepočet součtů, kurzy ČNB (ručně nebo automaticky v cloudu)
- **Sdílená domácnost** (cloud): pozvání partnera kódem, společné účty, transakce a rozpočty

## Placené funkce (Fáze 3)

Funkce vyžadující placené API (AI asistent, napojení na banku) jsou vypnuté a bez UI – rozhraní jsou připravená v `src/lib/integrations/`, přepínače v `src/lib/features.ts`. Jejich klíče nikdy nepůjdou do prohlížeče; budou potřebovat serverovou funkci (např. Supabase Edge Function). Skenování účtenek běží zdarma přes Tesseract.js.
