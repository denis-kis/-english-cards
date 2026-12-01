# English Cards

Osobná PWA aplikácia na učenie anglickej slovnej zásoby pomocou inteligentných kartičiek (algoritmus FSRS), navrhnutá pre slovenského používateľa s ADHD a dyslexiou. Dopĺňa Duolingo (gramatika) a ChatGPT (konverzácia) – sústredí sa len na slovíčka a frázy.

- **3 961 vstavaných kartičiek** (3 338 slov podľa CEFR-J A1–B2 + 623 fráz: práca na lodi, riečna plavba, pohovory, reštaurácie, cestovanie, nákupy, gramatické frázy, nepravidelné slovesá)
- slovenský preklad, približná výslovnosť, IPA, príklad vety s prekladom, slovný druh, kategória, úroveň
- vstupný adaptívny test (A1 → A2) s možnosťou prerušiť a pokračovať
- režimy: EN → SK, SK → EN, počúvanie, dopĺňanie slova vo vete
- spôsob odpovede: odkryť, výber zo 4 možností, písanie alebo diktovanie (mikrofón), striedanie (platí aj pre vstupný test)
- hra Dvojice ako v Duolingu: počúvaj a spáruj, EN → SK, SK → EN
- FSRS (ts-fsrs) so samostatným stavom pre oba smery, 4 tlačidlá: Neviem / Ťažké / Dobre / Ľahké
- výslovnosť cez systémové hlasy (britská / americká, normálna / pomalá, slovo aj veta)
- štatistiky, import z CSV/JSON/schránky (ChatGPT), kompletná záloha a obnova
- 100 % offline po prvom načítaní, bez registrácie, bez platených služieb
- svetlý/tmavý režim, veľkosť písma, rozostupy, vypnuteľné animácie

## Rýchly štart (vývoj)

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # jednotkové testy (Vitest)
npm run build        # produkčný build do dist/
npm run test:e2e     # Playwright (iPhone 13 viewport) proti dist/
```

Požiadavky: Node 22+. Pre e2e testy je potrebný Chromium od Playwrightu (`npx playwright install chromium`, ak nie je predinštalovaný).

## Nasadenie (HTTPS, zadarmo)

PWA vyžaduje HTTPS. Odporúčaná cesta je **GitHub Pages**, ktorú rieši hotový workflow `.github/workflows/deploy.yml`:

1. Vytvorte si na GitHube repozitár (napr. `english-cards`) a nahrajte doň tento projekt (`git push`).
2. V repozitári otvorte **Settings → Pages** a v časti *Build and deployment* vyberte **Source: GitHub Actions**.
3. Pri každom pushi do vetvy `main` sa spustia testy, build (s `BASE_PATH=/english-cards/`) a nasadenie.
4. Aplikácia bude na `https://<vaše-meno>.github.io/english-cards/`.

Alternatívy bez GitHubu (stačí nahrať priečinok `dist/`):

- **Cloudflare Pages** alebo **Netlify Drop** – pretiahnite `dist/` do prehliadača; pred buildom nastavte `BASE_PATH=/` (predvolené).
- Vlastná doména nie je potrebná.

Lokálne overenie produkčného buildu: `npm run build && npm run preview`.

## Inštalácia na iPhone

Podrobný návod je v [INSTALL_IPHONE.md](INSTALL_IPHONE.md). Skrátene: otvorte adresu v Safari → Zdieľať → **Pridať na plochu**.

## Dokumentácia

| Súbor | Obsah |
| --- | --- |
| [ARCHITECTURE.md](ARCHITECTURE.md) | technická architektúra, dátový model, FSRS, offline |
| [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) | etapy implementácie a akceptačné kritériá |
| [PROGRESS.md](PROGRESS.md) | stav jednotlivých etáp |
| [TEST_REPORT.md](TEST_REPORT.md) | automatizované testy a zoznam manuálnych testov na iPhone |
| [CHATGPT_IMPORT.md](CHATGPT_IMPORT.md) | prompt a formát pre generovanie kartičiek v ChatGPT |
| [DATA_SOURCES.md](DATA_SOURCES.md) | pôvod dát a licencie |
| [AGENTS.md](AGENTS.md) | pokyny pre vývojárov a AI agentov |

## Dôležité upozornenie k dátam

Všetky dáta sú uložené v IndexedDB prehliadača na zariadení. Vymazanie dát Safari alebo odstránenie aplikácie z plochy ich zmaže. Robte si pravidelne **Nastavenia → Záloha a obnova → Stiahnuť kompletnú zálohu** a súbor ukladajte do iCloud Drive.

## Licencia

Kód: MIT. Dáta: pozri [DATA_SOURCES.md](DATA_SOURCES.md).
