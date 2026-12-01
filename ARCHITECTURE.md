# Architektúra English Cards

## 1. Prehľad

Jednostránková aplikácia (SPA) bez servera. Všetko – slovník, stav učenia, história, nastavenia – je v prehliadači.

```
┌──────────────────────── iPhone / Mac (Safari) ────────────────────────┐
│  React UI (Dnes · Učenie · Slovíčka · Štatistiky · Nastavenia)        │
│      │ služby: queue · grade · placement · stats · importExport · tts │
│      ▼                                                                │
│  Dexie (IndexedDB)  ◄── seed: src/data/vocab.json (bundle, 3 961 ks)  │
│  Service worker (Workbox, precache všetkých assetov) → offline        │
└───────────────────────────────────────────────────────────────────────┘
```

Technológie: React 18, TypeScript 5, Vite 6, vite-plugin-pwa (Workbox `generateSW`), Dexie 4, ts-fsrs 4, zustand (nastavenia v pamäti), react-router 6, PapaParse (CSV), Vitest + fake-indexeddb, Playwright.

## 2. Dátový model (IndexedDB `english-cards`, schéma v1)

| Tabuľka | Kľúč | Obsah |
| --- | --- | --- |
| `cards` | `id` | kartička: `en, sk, pron, ipaUK, ipaUS, exEn, exSk, pos, level, category, tags[], note, rank, source (builtin/import/user), userEdited` |
| `states` | `cardId\|dir` | stav učenia pre každý smer (`en-sk`, `sk-en`): kompletný FSRS `Card` (due, stability, difficulty, reps, lapses, state…), `suspended`, `introducedAt` |
| `logs` | auto | každé hodnotenie: `cardId, dir, mode, grade, reviewedAt, elapsedMs, stateBefore, scheduledDays, stability, difficulty, typedAnswer?, kind` |
| `placement` | `cardId` | odpoveď vstupného testu (`know/unsure/dont`, `recalledActively`) |
| `daily` | `date` | denný agregát: opakovania, správne, „neviem“, nové, čas, položky testu |
| `categories` | `id` | vlastné kategórie (`custom:*`) |
| `meta` | `key` | nastavenia, verzia vstavaného slovníka, priebeh testu |

Vstavaný slovník sa pri prvom štarte (a pri zmene `version` v `vocab.json`) nahrá do `cards`; kartičky s `userEdited = true` sa nikdy neprepíšu. Vlastné a importované kartičky majú id `u-…`.

## 3. Plánovanie opakovaní (FSRS)

- `src/fsrs/scheduler.ts` obaľuje `ts-fsrs` s parametrami: `request_retention 0.9`, `maximum_interval 365`, krátkodobé učiace kroky zapnuté, fuzz zapnutý.
- Hodnotenia: Neviem = Again(1), Ťažké = Hard(2), Dobre = Good(3), Ľahké = Easy(4). Pri každom tlačidle sa zobrazí náhľad nasledujúceho intervalu (`scheduler.repeat`).
- **Smery sú nezávislé**: slovo má dva FSRS stavy. Režim *počúvanie* používa stav `en-sk`, režim *dopĺňanie vo vete* stav `sk-en`.
- **Zvládnuté slovo** (transparentné kritérium zobrazené v Štatistikách): stav `Review`, stabilita ≥ 21 dní a ≥ 3 opakovania – v každom učenom smere.
- V rámci jednej relácie sa kartička, ktorej nový termín je do 20 min (učiace kroky), zaradí na koniec fronty (max. 4×).

## 4. Fronta na deň (`features/review/queue.ts`)

1. Všetky stavy s `due ≤ teraz` (nepozastavené, povolené smery) zoradené podľa termínu; voliteľný denný limit opakovaní.
2. Nové kartičky: ešte nezavedené v žiadnom smere, filtrované podľa povolených kategórií a úrovní, zoradené **úroveň → frekvenčné poradie**; počet = denný limit − dnes už zavedené (`daily.newCards`).
3. Nové sa zavádzajú najprv v smere EN → SK (rozpoznanie), potom SK → EN (produkcia).
4. Režim karty: EN → SK striedavo *čítanie* / *počúvanie*; SK → EN striedavo *vybavenie* / *doplnenie do vety* (iba ak príklad obsahuje heslo – `findInSentence`).
5. Spôsob odpovede (`settings.answerMode`): `reveal` (otočiť), `choice` (4 možnosti – distraktory z kariet s rovnakým slovným druhom a úrovňou, `pickDistractors`), `typing` (kontrola s toleranciou preklepov) alebo `mixed` (EN → SK výber, SK → EN písanie). Výsledok iba navrhne hodnotenie; FSRS hodnotenie potvrdzuje používateľ.

Precvičovanie (kategória / úroveň / ťažké slová) používa rovnaký mechanizmus hodnotenia, ale nečerpá denný limit nových.

## 4b. Dvojice (`features/pairs`)

Hra na párovanie 5 dvojíc na kolo (ako v Duolingu). Výber kariet: učené karty podľa termínu, potom nové obsahové slová podľa frekvencie (bez determinantov/zámen/predložiek, bez dlhých položiek). Varianty: *počúvanie* (zvuk EN → text SK), *EN → SK*, *SK → EN*. Kolo nikdy neobsahuje dva rovnaké texty. Po hre: učené karty dostanú FSRS opakovanie v smere rozpoznania (bez chyby Good, inak Hard), nové karty sa nezavádzajú, len sa započítajú do dennej aktivity.

Diktovanie: `lib/speech.ts` (SpeechRecognition / webkitSpeechRecognition), jazyk podľa smeru (en-GB/en-US alebo sk-SK); pri nedostupnosti ostáva mikrofón klávesnice.

## 5. Vstupný test (`features/placement/placement.ts`)

- Kandidáti: vstavané jednoslovné heslá A1 → A2 podľa frekvencie (bez tematických fráz a trojíc nepravidelných slovies).
- Jedna karta: SK výraz → používateľ si vybaví EN → odkryje → označí, či si ho vybavil → *Nepoznám / Nie som si istý / Poznám*.
- Dôsledky: *Poznám* → oba smery dostanú stav „videné dvakrát dobre“ (termín kontrolného opakovania o niekoľko dní, nikdy nie „zvládnuté“); *Nie som si istý* → Hard (termín skoro); *Nepoznám* → zostáva nové. Ak používateľ slovo iba rozpoznal, smer SK → EN sa nastaví ako neisté.
- Priebeh (`meta.placementProgress`) umožňuje kedykoľvek prerušiť a pokračovať. Adaptívne ukončenie: ak je ≥ 14 z posledných 20 odpovedí „nepoznám“, aplikácia ponúkne ukončenie; zvyšok sa učí v dennom tréningu.

## 6. Výslovnosť

`lib/tts.ts` – Web Speech API. Výber hlasu: presný jazyk (en-GB/en-US) + lokálny + „enhanced/premium“ prednostne; fallback na ľubovoľný anglický hlas. Rýchlosť: nastaviteľná + tlačidlo „pomaly“ (×0,65). Hook `useTts` vracia upozornenie, ak chýba podpora, anglický hlas, požadovaný prízvuk alebo offline hlas.

## 7. Offline a PWA

- `vite-plugin-pwa` generuje manifest (standalone, ikony 192/512/maskable, `apple-touch-icon`) a service worker s precache všetkých buildov (vrátane `vocab` chunku, ~1,2 MB nekomprimované / ~330 kB gzip).
- Slovník je samostatný chunk (`manualChunks`), takže aktualizácie kódu nesťahujú znovu dáta.
- `registerType: 'prompt'` – nová verzia sa ponúkne lištou, nikdy sa nevynúti uprostred učenia.
- Safe-area: `viewport-fit=cover` + `env(safe-area-inset-*)` v layoute a tab bare.
- Rozhranie `BASE_PATH` umožňuje nasadenie do podpriečinka (GitHub Pages) aj na koreň domény.

## 8. Import / export

- Import: autodetekcia JSON / CSV (`,` `;` `\t` `|`) / riadkov „en ; sk“; tolerantné názvy stĺpcov; náhľad s chybami, upozorneniami a duplicitami (normalizovaný EN výraz) a tromi stratégiami (preskočiť / aktualizovať / pridať).
- Záloha: jeden JSON so všetkými tabuľkami (`schema: 1`). Obnova *replace* alebo *merge* (zlúčenie bez duplicitných logov, max. hodnoty v denných agregátoch). Dátumy FSRS sa pri obnove revivujú na `Date`.

## 9. Príprava na synchronizáciu

Všetky zmeny stavu sú odvoditeľné z `cards` + `logs` (append-only) + `placement` + `daily`. Budúci synchronizačný adaptér môže (a) exportovať zálohu do iCloud/WebDAV/Git, alebo (b) replikovať `logs` a `states` cez CRDT/last-write-wins podľa `updatedAt`. Žiadna časť UI nepredpokladá server.

## 10. Prístupnosť a dizajn

CSS premenné pre veľkosť písma, rozostup písmen a riadkov (`--font-scale`, `--letter-spacing`, `--line-height`), systémové písmo, kontrastné farby pre 4 hodnotenia, tlačidlá ≥ 56 px, jedna kartička na obrazovku, animácie vypnuteľné (`data-animations`), `prefers-reduced-motion` rešpektované, klávesové skratky na Macu (medzerník, 1–4).
