# Stav projektu

Posledná aktualizácia: 2026-12-01

| Etapa | Stav | Poznámka |
| --- | --- | --- |
| 0 Technická analýza | ✅ hotovo | zdroje dát a licencie overené, Playwright zladený s predinštalovaným Chromiom |
| 1 Slovník ≥ 3 000 | ✅ hotovo | 3 961 kartičiek (A1 1 260 · A2 1 644 · B1 738 · B2 319), 11 kategórií, všetky polia, IPA 100 % |
| 2 Jadro (DB, FSRS, fronta) | ✅ hotovo | samostatný stav pre oba smery, denný limit, transparentné „zvládnuté“ |
| 3 UI (5 sekcií) | ✅ hotovo | 4 režimy kartičiek, spôsob odpovede (odkryť / výber zo 4 / písanie / striedať), svetlý/tmavý, typografia, safe-area |
| 4 Vstupný test | ✅ hotovo | A1 → A2, aktívne vybavenie, prerušenie/pokračovanie, adaptívne ukončenie |
| 5 Výslovnosť | ✅ hotovo | GB/US, pomaly, slovo/veta, upozornenia; kvalita závisí od hlasov v zariadení |
| 6 Import/export/záloha | ✅ hotovo | CSV/JSON/text, náhľad, duplicity; záloha replace/merge; CSV export |
| 7 PWA + nasadenie | ✅ hotovo | manifest, ikony, SW, lišta aktualizácie, GitHub Pages workflow, návod |
| 8 Testy + dokumentácia | ✅ hotovo | 25 unit testov, 9 e2e testov; všetky dokumenty |
| 9 Nasadenie | ✅ hotovo | GitHub Pages: https://denis-kis.github.io/-english-cards/ (automaticky pri pushi do main) |

## Čo je overené automaticky vs. manuálne
- Automaticky (v tomto prostredí, Chromium, iPhone 13 viewport): pozri TEST_REPORT.md.
- **Zatiaľ neoverené na skutočnom iPhone**: diktovanie cez SpeechRecognition v Safari (fallback: mikrofón na klávesnici), inštalácia cez „Pridať na plochu“, správanie Safari hlasov (Web Speech), stiahnutie zálohy do Súborov, dlhodobá perzistencia IndexedDB. Postup manuálneho testu je v TEST_REPORT.md.

## História zmien
- 2026-12-01: hra Dvojice (počúvanie / EN→SK / SK→EN) a diktovanie odpovede mikrofónom.
- 2026-12-01: pridaný spôsob odpovede (výber zo 4 možností / písanie / striedať) pre tréning aj vstupný test; nasadenie na GitHub Pages.

## Známe obmedzenia / ďalšie kroky
- Preklady a príklady generoval jazykový model; úroveň kvality je dobrá, ale nie lexikografická – používateľ môže každú kartičku upraviť.
- Úrovne CEFR sú orientačné (CEFR-J + odhad).
- Bez synchronizácie medzi zariadeniami (prenos zálohou); architektúra na ňu pripravená.
- Možné vylepšenia: vlastný výber hlasu podľa mena, optimalizácia FSRS parametrov z vlastnej histórie (ts-fsrs optimizer), widget/notifikácie (iOS PWA notifikácie vyžadujú iOS 16.4+ a povolenie).
