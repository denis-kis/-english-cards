# Plán implementácie

Etapy zodpovedajú zadaniu projektu. Stav každej etapy je v [PROGRESS.md](PROGRESS.md), výsledky testov v [TEST_REPORT.md](TEST_REPORT.md).

## Etapa 0 – Technická analýza
- Overiť prostredie (Node 22, sieť, predinštalovaný Chromium pre Playwright).
- Vybrať licenčne vhodné zdroje: CEFR-J Wordlist (úrovne + slovné druhy), ipa-dict (IPA), frekvenčný zoznam na zoradenie.
- Rozhodnutia: React + TS + Vite + vite-plugin-pwa; Dexie nad IndexedDB; ts-fsrs; žiadny server; slovník ako samostatný bundle chunk nahratý do IndexedDB.

## Etapa 1 – Dátová pipeline a slovník (≥ 3 000 položiek)
- `select-seed.mjs`: výber A1/A2 kompletne + B1/B2 podľa frekvencie, pripojenie IPA, dedup podľa heslo+slovný druh.
- Generovanie prekladov, výslovnosti a príkladov v 17 blokoch + 4 tematické sady (loď, rieka, pohovory, každodenné, nákupy, reštaurácie, cestovanie, gramatika, nepravidelné slovesá) podľa `AGENT_PROMPT.md`.
- Validátor blokov, zlúčenie duplicít, `build-vocab.mjs` → `src/data/vocab.json`.
- Dokumentácia pôvodu a licencií (DATA_SOURCES.md).

## Etapa 2 – Jadro aplikácie
- Schéma DB, typy, nahrávanie slovníka s ochranou používateľských úprav.
- FSRS wrapper (hodnotenia, náhľad intervalov, kritérium „zvládnuté“).
- Denná fronta (due → nové podľa úrovne a frekvencie), hodnotenie s logom a denným agregátom, kontrola napísanej odpovede.

## Etapa 3 – Používateľské rozhranie
- Shell s piatimi sekciami, bezpečné okraje, svetlý/tmavý režim, typografické nastavenia.
- Kartička (4 režimy + písanie), lišta hodnotenia s intervalmi, relácia s opätovným zaradením učiacich sa kariet.
- Dnes, Učenie (test, tréning, precvičovanie kategórií/úrovní/ťažkých), Slovíčka (vyhľadávanie, filtre, editor, pozastavenie, vynulovanie), Štatistiky, Nastavenia.

## Etapa 4 – Vstupný test
- Kandidáti A1 → A2 podľa frekvencie, aktívne vybavenie pred odkrytím, 3 odpovede, perzistentný priebeh, adaptívne ukončenie, profil slovnej zásoby.

## Etapa 5 – Výslovnosť
- Web Speech API: výber hlasu (GB/US, lokálny, enhanced), pomalé prehranie, slovo aj veta, automatické prehranie, upozornenia na chýbajúce hlasy.

## Etapa 6 – Import, export, záloha
- Parsovanie CSV/JSON/textu, náhľad, validácia, duplicity, vlastné kategórie; kompletná záloha/obnova (replace/merge); CSV export; trvalé úložisko; CHATGPT_IMPORT.md.

## Etapa 7 – PWA a nasadenie
- Manifest, ikony (SVG → PNG), service worker, lišta aktualizácie, `BASE_PATH`, GitHub Pages workflow, návod na inštaláciu na iPhone.

## Etapa 8 – Testy a dokumentácia
- Vitest: FSRS, fronta, hodnotenie, import/export round-trip, vstupný test, slovník.
- Playwright (iPhone 13): načítanie + seed, relácia + perzistencia, vstupný test, import, nastavenia, záloha, offline.
- README, ARCHITECTURE, AGENTS, PROGRESS, TEST_REPORT, INSTALL_IPHONE.

## Akceptačné kritériá (mapovanie)
| Kritérium | Overenie |
| --- | --- |
| Produkčný build prechádza | `npm run build` (tsc + vite + SW) |
| Kartičky a FSRS fungujú | `scheduler.test.ts`, `queue.test.ts`, e2e „daily session“ |
| Vstupný test funkčný | `placement.test.ts`, e2e „placement“ |
| Databáza ≥ 3 000 | `seed.test.ts` (3 961, všetky polia) |
| Import/export bez straty | `importExport.test.ts` (round-trip), e2e „import“, „backup“ |
| História prežije reštart | e2e „persistence after reload“ (IndexedDB) |
| Offline otestovaný | e2e „works offline“ (SW + `setOffline`) |
| Mobilné rozhranie | e2e na iPhone 13 viewport + snímky obrazovky; manuálny test na reálnom iPhone (TEST_REPORT.md) |
| Návod na nasadenie a inštaláciu | README.md, INSTALL_IPHONE.md |
