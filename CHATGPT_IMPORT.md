# Import kartičiek z ChatGPT

Po každej lekcii (Duolingo, konverzácia s ChatGPT, práca na lodi) si môžete nechať vygenerovať kartičky a naimportovať ich do English Cards. Import nájdete v aplikácii: **Slovíčka → Importovať kartičky** alebo **Nastavenia → Import kartičiek**.

## 1. Prompt pre ChatGPT (skopírujte celý)

```
Si lexikograf pre slovenského študenta angličtiny (úroveň A2, cieľ B1, má dyslexiu).
Z nasledujúceho textu / zoznamu slov vytvor kartičky vo formáte CSV so stredníkom ako oddeľovačom.
Prvý riadok musí byť presne táto hlavička:

en;sk;pron;ipa;exEn;exSk;pos;level;category;note

Pravidlá pre každý riadok:
- en: anglické slovo alebo fráza (slovesá bez "to", podstatné mená v jednotnom čísle)
- sk: slovenský preklad (max. 3 významy oddelené čiarkou), spisovná slovenčina, nie čeština
- pron: približná výslovnosť slovenskými písmenami, napr. "bjútiful", "wörk", "think"
- ipa: britská IPA v lomkách, napr. /ˈbjuːtɪfl/
- exEn: jedna krátka prirodzená veta (5–12 slov), ktorá obsahuje slovo z "en"
- exSk: slovenský preklad tej vety
- pos: jedno z: noun, verb, adjective, adverb, pronoun, preposition, conjunction, phrase, other
- level: odhad A1, A2, B1 alebo B2
- category: jedno z: core, daily, travel, ship, river, interview, shopping, restaurant, grammar, phrases
  alebo vlastná kategória vo formáte custom:nazov (napr. custom:lekcia-12)
- note: voliteľná krátka poznámka po slovensky (môže byť prázdna)
- Žiadne úvodzovky okrem prípadu, keď text obsahuje stredník. Žiadne prázdne riadky, žiadny text pred ani za CSV.
- Nevymýšľaj zriedkavé významy; vyber ten, ktorý zodpovedá kontextu lekcie.
- Vytvor maximálne 25 kartičiek, najužitočnejšie slová najprv.

Text lekcie:
<<< sem vložte text alebo zoznam slov >>>
```

## 2. Príklad výstupu

```
en;sk;pron;ipa;exEn;exSk;pos;level;category;note
mooring line;kotviace lano;múring lajn;/ˈmʊərɪŋ laɪn/;Check the mooring lines before departure.;Pred odchodom skontroluj kotviace laná.;noun;B1;ship;
notice period;výpovedná lehota;noutis píried;/ˈnəʊtɪs ˌpɪəriəd/;My notice period is one month.;Moja výpovedná lehota je jeden mesiac.;noun;B1;interview;
run out of;minúť sa (niečo);ran aut ov;/rʌn aʊt əv/;We have run out of clean towels.;Minuli sa nám čisté uteráky.;phrase;A2;phrases;frázové sloveso
```

## 3. Ako naimportovať na iPhone

1. V ChatGPT podržte prst na odpovedi → **Kopírovať**.
2. Otvorte English Cards → **Slovíčka → Importovať kartičky**.
3. Ťuknite na **Vložiť zo schránky** (alebo podržte prst v textovom poli → Vložiť).
4. Ťuknite **Skontrolovať** – zobrazí sa náhľad s počtom platných riadkov, chybami a duplicitami.
5. Pri duplicitách vyberte: **Preskočiť** (ponechať pôvodnú kartičku), **Aktualizovať** (prepísať preklad/príklad) alebo **Pridať znova**.
6. Ťuknite **Importovať**.

Na Macu môžete výstup uložiť ako `.csv` alebo `.json` a použiť **Vybrať súbor**.

## 4. Alternatívne formáty

**JSON** (pole objektov s rovnakými kľúčmi; `tags` môže byť pole):

```json
[
  { "en": "gangway", "sk": "lodná lávka", "pron": "gengwej", "ipa": "/ˈɡæŋweɪ/",
    "exEn": "Please use the gangway carefully.", "exSk": "Používajte lávku opatrne, prosím.",
    "pos": "noun", "level": "B1", "category": "ship", "tags": ["safety"] }
]
```

**Rýchly text** (iba slovo a preklad, jeden pár na riadok):

```
deckhand ; palubný námorník
berth ; kotvisko
```

Akceptované názvy stĺpcov sú tolerantné (napr. `english`/`word` = `en`, `slovak`/`preklad` = `sk`, `example` = `exEn`, `cefr` = `level`).

## 5. Čo import kontroluje

- povinné polia `en` a `sk` (riadok bez nich sa preskočí a zobrazí sa chyba),
- neznámy slovný druh alebo úroveň → nahradí sa predvolenou hodnotou s upozornením,
- duplicity voči existujúcim kartičkám (porovnáva sa normalizovaný anglický výraz) aj v rámci súboru,
- nová `custom:` kategória sa automaticky vytvorí a objaví sa v zozname kategórií.

Naimportované kartičky sa učia rovnako ako vstavané (FSRS, oba smery) a sú súčasťou kompletnej zálohy.
