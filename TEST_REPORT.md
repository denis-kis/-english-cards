# Správa o testovaní

Dátum: 2026-12-01 (posledný beh) · prostredie: Linux kontajner, Node 22.23, Chromium 1243 (Playwright 1.63), emulácia iPhone 13 (390 × 664 CSS px, touch, Safari UA).

## 1. Automatizované testy

### Produkčný build
`npm run build` → `tsc -b` bez chýb, Vite build OK, Workbox precache 15 súborov (~1,75 MB). Chunky: `vocab` (slovník), `react`, `vendor`, `index`.

### Jednotkové / integračné testy (Vitest, jsdom + fake-indexeddb) – 25 testov, všetky prešli
| Súbor | Testy | Čo overujú |
| --- | --- | --- |
| `src/fsrs/scheduler.test.ts` | 5 | Again → učenie v minútach, Easy → opakovanie o dni; rastúce intervaly podľa hodnotenia; počítanie výpadkov; seedovanie z testu neinflatuje stabilitu a nie je „zvládnuté“; kritérium zvládnutia |
| `src/features/review/queue.test.ts` | 7 | `findInSentence` (tvary, frázy, hranice slov); normalizácia a tolerancia preklepov pri písaní; poradie nových podľa úrovne a frekvencie; filtre kategórií/úrovní; due pred novými; denný limit; samostatné stavy pre oba smery; logy; výber distraktorov pre výber zo 4 (rovnaký slovný druh/úroveň, bez opakovania správnej odpovede) |
| `src/features/import/importExport.test.ts` | 5 | CSV s hlavičkou a aliasmi, riadky so stredníkom, JSON; náhľad (chyby, duplicity v DB aj v dávke), stratégie skip/update; **round-trip zálohy** – po `replace` zhodné karty, logy, denné agregáty, FSRS dátumy; `merge` nezdvojuje logy |
| `src/features/placement/placement.test.ts` | 3 | začína najfrekventovanejšími A1, pokračovanie po prerušení; seedovanie stavov (poznám → Review s neskorším termínom, nepoznám → nové a zavedie sa v tréningu); profil slovnej zásoby; rozpoznanie bez vybavenia → SK→EN neisté |
| `src/features/pairs/pairs.test.ts` | 3 | kolá po 5 bez duplicitných textov, výber kariet (učené → nové, bez dlhých položiek), záznam výsledkov (FSRS pre učené, denné počítadlá pre ostatné) |
| `src/db/seed.test.ts` | 2 | slovník ≥ 3 000, unikátne id, všetky povinné polia, IPA, distribúcia úrovní; seed raz, re-seed zachová používateľské úpravy |

### End-to-end (Playwright, `npm run test:e2e`) – 9 testov, všetky prešli
1. **Načítanie a seed** – Dnes sa zobrazí, výzva na vstupný test, zoznam má 39xx kartičiek, vyhľadávanie nájde „bollard“.
2. **Denný tréning** – 1/20, odkrytie, tlačidlo *Dobre* s intervalom, *Neviem* zaradí kartu znova (počet rastie), po návrate na Dnes „dnes zopakované 2“, Štatistiky ukazujú rozpracované > 0 (**perzistencia po reštarte stránky**).
3. **Vstupný test** – 3 odpovede (poznám s aktívnym vybavením, neisté, nepoznám), po opätovnom otvorení Dnes: „Zodpovedané: 3 · poznám 1“.
4. **Import** – vložený CSV text, náhľad „2 platných, 1 duplicít“, import, kartička viditeľná v zozname, úprava prekladu v editore sa uloží.
5. **Nastavenia** – spôsob odpovede „Písanie“ + tmavý motív, pretrvá po reloade; písanie nesprávnej odpovede zobrazí „Nesprávne“.
6. **Výber zo 4** – v nastaveniach „Výber zo 4“, v relácii 4 možnosti, po ťuknutí výsledok a hodnotenie; vstupný test ponúka tiež 4 možnosti.
7. **Dvojice** – nesprávna dvojica sa odmietne (červené zvýraznenie), spárovanie všetkých 5 dvojíc ukončí hru so súhrnom.
8. **Záloha** – stiahnutý JSON má `app: english-cards` a > 3 000 kariet.
9. **Offline** – po aktivácii service workera `context.setOffline(true)` + reload → aplikácia sa načíta a relácia funguje.

### Vizuálna kontrola (snímky obrazovky, iPhone 13)
Dnes, vstupný test (predná/zadná strana), kartička EN→SK a SK→EN, doplňovanie vo vete v tmavom režime, Učenie, Slovíčka, Štatistiky, Nastavenia. Nájdená a opravená chyba: pri dlhej kartičke sa lišta hodnotenia posúvala pod okraj – karta teraz roluje vnútri a tlačidlá sú vždy viditeľné.

## 2. Manuálne testy na skutočnom iPhone (zatiaľ NEVYKONANÉ)
Tieto body nemožno overiť v kontajneri a treba ich prejsť po nasadení:

| # | Test | Očakávanie |
| --- | --- | --- |
| M1 | Safari → Zdieľať → Pridať na plochu | ikona EN→SK, názov English Cards |
| M2 | Spustenie z plochy | celá obrazovka, bez lišty Safari, obsah nezasahuje do výrezu/indikátora Home |
| M3 | Režim Lietadlo → spustiť z plochy | aplikácia sa načíta, tréning funguje |
| M4 | Výslovnosť: Nastavenia → Vyskúšať hlas; GB/US; pomaly; veta | zvuk počuť; pri chýbajúcom hlase upozornenie |
| M5 | Počúvací režim | automatické prehranie pri zobrazení karty (iOS môže vyžadovať prvé ťuknutie v relácii) |
| M6 | Záloha → uloženie do Súborov/iCloud; obnova na Macu | súbor sa uloží; obnova zlúči dáta |
| M11 | Diktovanie: tlačidlo mikrofónu v režime písania (Safari si vypýta prístup k mikrofónu); fallback mikrofón na klávesnici | rozpoznaný text sa vyplní a skontroluje |
| M7 | Import zo schránky (ChatGPT app → kopírovať → Vložiť zo schránky) | náhľad a import |
| M8 | Zmena veľkosti písma / rozostupov / tmavý režim | okamžitá zmena, pretrvá po reštarte |
| M9 | Zatvoriť aplikáciu uprostred relácie a otvoriť po dni | hodnotené karty uložené, nové Dnes správne |
| M10 | Aktualizácia po novom nasadení | lišta „Nová verzia“ → Aktualizovať, dáta zachované |

## 3. Ako testy spustiť
```bash
npm test                 # Vitest
npm run build            # musí predchádzať e2e
npm run test:e2e         # Playwright (spustí vite preview na :4173)
```
