# Rozhodnutí (DECISIONS)

Nejasnosti ze specifikace a zvolená výchozí řešení.

## Architektura a provoz zdarma
- **Next.js 15 (App Router) + Supabase Free + Vercel Hobby.** Žádná placená služba ani API.
- **Opakované transakce bez cronu.** Splatné výskyty se dopisují při každém načtení aplikace (`materializeRecurring` v `src/lib/data.ts`). Vercel Cron (Hobby: 1× denně) ani `pg_cron` nejsou potřeba. Duplicitám brání unikátní index `(recurring_id, date)`.
- **Výpočty opakování v TypeScriptu** (`src/lib/domain/recurring.ts`), ne v SQL – jsou pokryté testy. Měsíční opakování drží den ze začátku (31. → poslední den kratšího měsíce).
- **Zůstatky** počítá SQL view `account_balances` (security_invoker, respektuje RLS). Stejný vzorec je v `balances.ts` kvůli testům.
- **Placené funkce Fáze 3** jsou za přepínači v `src/lib/features.ts`; bez klíče v proměnných prostředí jsou vypnuté.

## Datový model
- **Peníze** = `bigint` v haléřích, vždy kladné; směr určuje `type`. Počáteční zůstatek účtu smí být záporný (kreditka).
- **Převod je jeden řádek** (`account_id` → `transfer_account_id`), bez kategorie. Do příjmů/výdajů se nepočítá.
- **`profiles`** místo `users` (uživatele spravuje Supabase Auth). Profil a výchozí kategorie vytvoří trigger při registraci.
- **`recurring`** má typované sloupce místo JSON šablony (cizí klíče, validace).
- **Podkategorie** jsou jen jednoúrovňové. Výdaje v grafu se sčítají do hlavní kategorie.
- **Mazání kategorií/účtů = archivace**, aby historické transakce nepřišly o údaje.
- **`household_id`** je připravený (zatím nepoužitý) pro sdílenou domácnost ve Fázi 3.

## Funkce
- **Měna**: v MVP jedna měna na uživatele (z profilu). Přepočty kurzů ČNB až ve Fázi 3.
- **Zbývající částka na dashboardu** = příjmy − výdaje za aktuální měsíc. Pokud je nastavený měsíční rozpočet, zobrazí se navíc „z rozpočtu zbývá“.
- **Porovnání s minulým měsícem** se dělá ke stejnému dni v měsíci (30. 11. vs. 1.–30. 10.), jinak by na začátku měsíce vycházel vždy velký pokles.
- **Smazání transakce** bez potvrzovacího dialogu, s 5s lištou „Zpět“. Smazání se odešle až po vypršení.
- **Duplikace** předvyplní formulář stejnými údaji a dnešním datem.
- **Úprava opakované transakce** mění jen daný výskyt. Pravidlo se pozastavuje/maže v „Opakované platby“; po obnovení se zmeškané výskyty nedopisují.
- **Import CSV**: zpracování probíhá v prohlížeči; záporná částka = výdaj, kladná = příjem. Podporuje `;`/`,`/tab, UTF-8 i Windows-1250, české i ISO datumy. Deduplikace přes `import_hash` (stejný výpis lze nahrát znovu).
- **Export**: jeden CSV soubor (`;`, UTF-8 s BOM pro Excel) – transakce a pod nimi účty.
- **Datum „dnes“** se počítá v časové zóně Europe/Prague (server na Vercelu běží v UTC).
- **Spodní navigace „Rozpočty“** vede ve Fázi 1 na zástupnou stránku; obsah přijde ve Fázi 2.

## Bezpečnost
- **RLS** na všech tabulkách; politiky navíc ověřují, že účet/kategorie v transakci patří stejnému uživateli.
- **Skrýt částky**: rozmazání přes CSS, volba se pamatuje v `localStorage` daného zařízení.
- **Zámek PINem/biometrií** zatím není (přesunuto do Fáze 2) – na mobilu zatím chrání zámek telefonu a session Supabase.
- **Smazání účtu (GDPR)**: RPC `delete_my_account` smaže uživatele v `auth.users`, data kaskádově zmizí.
- **Service worker** necachuje stránky s finančními daty, jen statické soubory a offline stránku.
