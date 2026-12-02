# Rozhodnutí (DECISIONS)

Nejasnosti ze specifikace a zvolená výchozí řešení.

## Architektura a provoz zdarma
- **Dva režimy úložiště za jedním rozhraním** (`src/lib/store/repo.ts`):
  - **Lokální (výchozí)** – `LocalRepo`, data v IndexedDB prohlížeče. Žádný server, žádný účet, funguje offline.
  - **Cloud (volitelný)** – `CloudRepo`, Supabase Free. Zapne se jen vyplněním `NEXT_PUBLIC_SUPABASE_URL` a `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
  UI zná jen rozhraní `Repo`, takže oba režimy mají stejné funkce a chování.
- **Statický export Next.js** (`output: "export"`). Všechny stránky jsou klientské, žádné Server Actions ani API routes. Hostovat jde zdarma kdekoli (Vercel Hobby, Netlify, GitHub Pages, Cloudflare Pages). Detail transakce je proto `/transakce/upravit?id=…` místo dynamické cesty.
- **Lokální úložiště drží celý stav v paměti** a po každé změně ho uloží do IndexedDB jako jeden záznam. Pro osobní finance (tisíce transakcí) je to rychlé a jednoduché; zápisy jdou přes frontu, aby se nepřepisovaly. Aplikace žádá prohlížeč o trvalé úložiště (`navigator.storage.persist`).
- **Záloha** je JSON soubor (Nastavení → Záloha a export). V lokálním režimu se po 14 dnech bez zálohy zobrazí připomínka na přehledu.
- **Přechod do cloudu později:** po zapnutí Supabase nabídne Nastavení „Přenést do cloudu“ – data z IndexedDB se nahrají do (prázdného) cloudového účtu. Dostanou nová ID a přepočítají se otisky importu, aby deduplikace CSV fungovala dál. Lokální kopie zůstává jako záloha.
- **Opakované transakce bez cronu.** Splatné výskyty se dopisují při každém otevření aplikace (`materializeRecurring`). V cloudu brání duplicitám (např. ze dvou zařízení) unikátní index `(recurring_id, date)`, lokálně kontrola existujícího data.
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

## Fáze 2
- **Rozpočet kategorie je stálý měsíční limit** (platí pro každý měsíc), ne záznam pro konkrétní měsíc – nastavuje se jednou, ne každý měsíc znovu. Limit jde dát jen hlavní výdajové kategorii; podkategorie se do ní započítávají.
- **Celkový rozpočet** = měsíční rozpočet z profilu (onboarding/Nastavení); když není nastavený, použije se součet limitů kategorií. Čerpání = všechny výdaje měsíce.
- **Barvy čerpání:** zelená < 80 %, oranžová 80–100 % (včetně přesně 100 %), červená > 100 %. Vždy s ikonou a procenty, nikdy jen barvou.
- **Upozornění při 80 % a 100 %** se zobrazují v aplikaci (na přehledu a v Rozpočtech) a zmizí, jakmile podmínka neplatí. Systémové notifikace nejsou – bez serveru by se neposílaly spolehlivě.
- **Bezpečná denní útrata** = zbývající celkový rozpočet ÷ zbývající dny včetně dneška, zaokrouhleno dolů na haléře; při přečerpání 0. Jen pro aktuální měsíc.
- **Spořicí cíle** jsou evidence: vklady (a výběry jako záporný vklad) nepřesouvají peníze mezi účty ani se nepočítají do výdajů. Skutečný přesun peněz se zapisuje jako převod.
- **Doporučená měsíční úložka** = zbývající částka ÷ počet měsíců do termínu, počítá se aktuální i měsíc termínu; zaokrouhleno nahoru. Bez termínu se nepočítá, po termínu = celý zbytek.
- **Předplatné** = aktivní opakované výdaje. Měsíční součet přepočítává týdenní (×52/12), denní (×365/12) a roční (÷12) platby; roční součet = 12 × měsíční.
- **Analýzy:** trend za 12 měsíců včetně aktuálního; průměr po kategoriích za posledních 12 **ukončených** měsíců, ale dělí se jen měsíci od první transakce (nový uživatel nemá průměr rozředěný prázdnými měsíci); míra úspor = (příjmy − výdaje) ÷ příjmy; kalendář s 5 stupni intenzity podle nejdražšího dne měsíce.
- **Barvy grafů** jsou z ověřené palety pro barvoslepé (příjmy modrá, výdaje oranžová, kalendář jednobarevná modrá škála). Zelená/červená by pro deuteranopy splývala. Graf má i tabulkový pohled.
- **Pravidla kategorizace:** popis *obsahuje* text pravidla, bez ohledu na velikost písmen a diakritiku; při více shodách vyhrává nejdelší text. Pravidlo se použije jen na transakci stejného typu jako jeho kategorie (výdaj/příjem). Stejný text pravidla = úprava existujícího, ne duplicita.
- **Kdy se pravidla použijí:** nová transakce bez kategorie, import CSV, a tlačítko „Použít na nezařazené“. Ručně zvolenou kategorii pravidla nikdy nepřepíší.
- **Návrh pravidla** se nabídne po uložení úpravy, která změnila kategorii transakce s popisem (pokud už stejné pravidlo neplatí). Navržený text = první „slovo obchodníka“ z popisu (např. „ALBERT HM 1234“ → „ALBERT“), uživatel ho může upravit.
- **Zámek aplikace** (přesunuto z Fáze 1): PIN 4–8 číslic, uložený jen jako PBKDF2-SHA256 otisk se solí (150 000 iterací); po 5 špatných pokusech 30 s čekání. Zamyká se při novém spuštění a po nastavené době na pozadí. Biometrie přes WebAuthn (platformní ověřovač) – bez serveru jde o místní bránu, ne kryptografickou ochranu dat. Zámek je per zařízení.
- **Zapomenutý PIN:** v cloudu odhlášení (data zůstanou na serveru); lokálně jen smazáním dat v zařízení (jinak by zámek šel obejít) – obnova ze zálohy.

## Fáze 3
- **Pořadí a rozsah:** vše zdarma kromě AI asistenta a napojení na banku, které jsou jen připravené (`src/lib/integrations`, přepínače v `features.ts`, bez UI).
- **Dluhy a půjčky** jsou evidence oddělená od účtů (jako spořicí cíle). Splátky snižují zbývající částku; přeplatek = splaceno. Součty nahoře jen v hlavní měně, ostatní měny u položek.
- **Dělení útrat:** skupiny s ostatními členy jako jmény (nepotřebují aplikaci); uživatel je vždy člen „Ty“. Výdaj se dělí rovným dílem (haléře navíc dostanou první členové, součet vždy sedí) nebo přesnými částkami. „Vyrovnáno“ zapíše platbu. Vyrovnání počítá hladový algoritmus s minimem plateb. Dělení se nepromítá do účtů – svůj podíl si uživatel zapíše jako běžný výdaj. Člena se záznamy nejde odebrat (salda by nesouhlasila).
- **Režim podnikání:** příznak „firemní“ a volné štítky u transakce; zapíná se v Nastavení. Přehled za rok, srovnání skutečných výdajů s paušálem (80/60/40/30 %, stropy od roku 2024) a CSV export. Jde o orientační podklad, ne daňové poradenství.
- **Měsíční shrnutí** se kreslí do canvasu v prohlížeči (1080 × 1350 px) a sdílí přes systémové sdílení / stáhne. Varianta „bez částek“ ukazuje jen procenta a počty. Výchozí měsíc = minulý (ukončený).
- **Gamifikace:** „zbytečné útraty“ = uživatelem vybrané kategorie (výchozí Zábava, Restaurace, Rozvoz; vybraná hlavní kategorie zahrnuje i podkategorie). Série se počítá od dne onboardingu do dneška včetně. Odznaky se počítají z dat (nic se neukládá), takže se při smazání dat přepočítají.
- **Skenování účtenek:** Tesseract.js s českým modelem běží v prohlížeči; soubory (~10 MB) se při buildu kopírují do `public/ocr` (skript `scripts/copy-ocr.mjs`) a stahují se až při prvním skenování – žádná CDN, fotka neopouští zařízení. Service worker je pak drží v cache (funguje offline). Rozpoznaná data jen předvyplní formulář; uživatel je vždy zkontroluje. Priorita částky: „K úhradě“ > „Celkem“ > … > největší částka na účtence.
- **Více měn:** měna patří účtu; transakce jsou v měně svého účtu. Součty, grafy, rozpočty a analýzy se přepočítávají na hlavní měnu **aktuálním** kurzem (ne historickým k datu transakce – zjednodušení). Kurz = Kč za 1 jednotku (jako ČNB), přepočet mezi měnami přes CZK. Chybí-li kurz, částky se ze součtů vynechají a zobrazí se upozornění. Převod mezi účty v různých měnách má dvě částky (odepsaná / připsaná).
- **Kurzy ČNB:** ČNB nepovoluje stahování z prohlížeče (CORS). Proto: ruční zadání (vždy), nebo Supabase Edge Function `cnb-rates` (zdarma, v cloudu), nebo vlastní URL v `NEXT_PUBLIC_RATES_URL`. Pokus o přímé stažení z prohlížeče skončí síťovou chybou v konzoli, kterou nejde potlačit – aplikace ji zachytí a vysvětlí.
- **Sdílená domácnost (jen cloud):** domácnost má vlastníka; členové pracují s jeho daty („společný prostor“). RLS místo `auth.uid()` používá `current_space()` (vlastník domácnosti člena, jinak uživatel sám). Člen může být jen v jedné domácnosti; jeho vlastní data zůstanou uložená, ale během členství nejsou vidět. Pozvánka = 8znakový kód (lze vyměnit). Zrušení domácnosti / odchod / odebrání člena data nemaže. Smazání účtu vlastníka smaže i domácnost.

## Bezpečnost
- **RLS** na všech tabulkách; politiky navíc ověřují, že účet/kategorie v transakci patří stejnému uživateli.
- **Skrýt částky**: rozmazání přes CSS, volba se pamatuje v `localStorage` daného zařízení.
- **Zámek PINem/biometrií** – viz Fáze 2. Data v IndexedDB zámek nešifruje; chrání proti nahlédnutí v odemčeném telefonu, ne proti útočníkovi s přístupem k souborům prohlížeče.
- **Smazání účtu (GDPR)**: RPC `delete_my_account` smaže uživatele v `auth.users`, data kaskádově zmizí.
- **Service worker** cachuje stránky (jsou to jen „kostry“ bez dat) a statické soubory, takže aplikace funguje i offline. Odpovědi Supabase API se necachují.
- **Placené klíče (Fáze 3)** nikdy nepůjdou do prohlížeče – takové funkce budou potřebovat serverovou funkci (např. Supabase Edge Function).

## Design (redesign podle skillu unslop)
- **Směr:** osobní účetní kniha v kapse – klidná, přesná, trochu hřejivá. Svět papíru a účtenek.
- **Písmo:** IBM Plex Sans (hostované s aplikací přes @fontsource, funguje offline), váhy 400/500 (600 výjimečně). Částky s číslicemi pevné šířky (`.num`). Mono písmo jsem zkusil a zahodil: český formát čísel s mezerami tisíců v něm vypadá roztrhaně.
- **Barvy:** neutrální rampa s nádechem papíru, tři role textu (fg / muted / faint), jeden akcent (zelená „inkoust“). Barvy kategorií jen v obsahu (skládaný pruh výdajů, tečky). Stavy rozpočtu (ok / warn / over) vždy s ikonou a procenty.
- **Ikony:** jedna sada (lucide), 18 px, tah 1,5, v barvě textu. Emoji z rozhraní pryč. Kategorie a cíle ukládají klíč ikony (`cart`, `home`…); starší data s emoji se mapují v `src/lib/icons.tsx`, takže není potřeba migrace.
- **Momenty:** hlavní karta přehledu (velká částka, pruh čerpání se značkou „kde v měsíci jsme“) a celkový zůstatek jako platební karta vykreslená v kódu na stránce Účty.
- **Podpis:** tečkované vodítko mezi popiskem a částkou (`.leader`), jako na účtence – jen v souhrnných seznamech.
- **Grafy:** podíl kategorií = jeden skládaný pruh + seřazený seznam (místo koláče). Trend: výdaje v akcentu, příjmy tlumeně.
- **Texty:** bez vykřičníků, pozdravů a teček na konci krátkých popisků.
- **Pohyb:** žádné pulzování ani barevné stíny; přechody jen barvy/průhlednosti/transformace, 150 ms; respektuje `prefers-reduced-motion`.
- **Výchozí barvy kategorií** jsou ztlumené do tónů „papírového“ světa; existující data se nemění.
