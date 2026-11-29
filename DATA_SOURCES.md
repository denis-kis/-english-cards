# Zdroje dát a licencie

Vstavaný slovník (`src/data/vocab.json`, 3 961 kartičiek) vznikol spojením viacerých zdrojov. Tento dokument popisuje, odkiaľ ktorá informácia pochádza a za akých podmienok sa smie používať.

## 1. Zoznam slov, slovné druhy a úrovne A1–B2

**CEFR-J Wordlist Version 1.5** (Tono Laboratory, Tokyo University of Foreign Studies), distribuovaný projektom Open Language Profiles: <https://github.com/openlanguageprofiles/olp-en-cefrj>

- Súbor: `data/raw/cefrj-vocabulary-profile-1.5.csv` (7 798 hesiel s úrovňou a slovným druhom).
- Podmienky použitia: bezplatné použitie na výskumné aj komerčné účely s uvedením zdroja. Citácia: *The CEFR-J Wordlist Version 1.5. Compiled by Yukio Tono, Tokyo University of Foreign Studies.*
- Výber: všetky heslá A1 (1 131) a A2 (1 387), najfrekventovanejších 560 hesiel B1 a 260 hesiel B2 → 3 338 slov.

> **Dôležité:** úrovne A1–B2 pri jednotlivých slovách sú úrovne CEFR-J (japonský variant CEFR určený pre učiacich sa angličtinu), nie oficiálna klasifikácia Rady Európy. Úrovne pri frázach v tematických sadách (`ship-*`, `river-*`, `daily-*` …) sú **vlastný odhad** autora dát. Aplikácia ich všade označuje ako orientačné.

## 2. Frekvenčné poradie

**google-10000-english / 20k.txt** (Josh Kaufman), odvodené z Google Web Trillion Word Corpus (Brants & Franz, LDC): <https://github.com/first20hours/google-10000-english>

- Použité len na **zoradenie** slov podľa bežnosti (pole `rank`). Samotný zoznam sa v aplikácii nedistribuuje.
- Licencia: podľa README repozitára je povolené vzdelávacie a osobné použitie; komerčné použitie vyžaduje licenciu LDC. Pole `rank` je odvodená metadáta pre osobnú aplikáciu.

## 3. IPA výslovnosť

**ipa-dict** (open-dict-data): <https://github.com/open-dict-data/ipa-dict>

- `en_US.txt` – odvodené z CMU dict / cmudict-ipa, licencia **MIT** → pole `ipaUS`.
- `en_UK.txt` – odvodené z projektu *ipacards*, licencia **GPL-3.0** → pole `ipaUK`. Pre osobné použitie bez problému; pri verejnej distribúcii dátového súboru treba rešpektovať GPL (alebo pole `ipaUK` vynechať – skript `scripts/build-vocab.mjs` to umožňuje upraviť).
- Pri viacslovných heslách (napr. *credit card*) a pri frázach IPA chýbala; doplnil ju generátor (britský štandard), označené ako odvodené, nie slovníkové.

## 4. Slovenské preklady, približná výslovnosť, príklady viet, poznámky, kategórie

Vytvorené pre tento projekt jazykovým modelom (Claude) podľa presného zadania v `data/seed/AGENT_PROMPT.md` a automaticky validované (`scripts/validate-chunk.mjs`: úplnosť polí, duplicity, kontrola českých znakov ř/ě/ů, prítomnosť hesla v príklade). Kontrola kvality:

- 17 blokov po 200 slov + 4 tematické sady (loď, rieka, každodenná komunikácia, pohovory, nakupovanie, reštaurácie, cestovanie, gramatické frázy, nepravidelné slovesá);
- všetky bloky prešli validátorom bez chýb; náhodné vzorky boli skontrolované ručne;
- 66 duplicít (rovnaké heslo v slovnom zozname aj v tematickej sade) bolo zlúčených (kategória sa pridala ako `tag`) alebo ponechaných, ak išlo o iný význam (napr. *bridge* = most / kapitánsky mostík).

Preklady nie sú lexikografická autorita. **Každú kartičku možno v aplikácii upraviť** (Slovná zásoba → kartička → Upraviť); upravené kartičky sa pri aktualizácii vstavaného slovníka neprepíšu.

## 5. Ako dáta znova vygenerovať

```bash
# 1. stiahnuť zdroje do priečinka raw/ (cefrj.csv, g20k.txt, en_US.txt, en_UK.txt)
node scripts/select-seed.mjs raw/        # -> data/seed/words.json
node scripts/make-chunks.mjs             # -> data/seed/chunks/chunk-NN.json
# 2. pre každý blok vygenerovať data/generated/chunk-NN.jsonl podľa data/seed/AGENT_PROMPT.md
node scripts/validate-chunk.mjs 01       # validácia bloku
node scripts/build-vocab.mjs             # -> src/data/vocab.json
```
