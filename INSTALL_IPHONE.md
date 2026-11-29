# Inštalácia English Cards na iPhone (a Mac)

## Predpoklady

- Aplikácia je nasadená na adrese s **HTTPS** (napr. `https://<meno>.github.io/english-cards/`). Postup nasadenia je v [README.md](README.md).
- iPhone s iOS 16.4 alebo novším (odporúčané iOS 17+), prehliadač **Safari**. Chrome ani Firefox na iPhone inštaláciu PWA nepodporujú.

## Krok za krokom

1. Otvorte adresu aplikácie v Safari a počkajte, kým sa zobrazí obrazovka **Dnes**.
2. Ťuknite na tlačidlo **Zdieľať** (štvorec so šípkou nahor v spodnej lište Safari).
3. Posuňte zoznam a ťuknite na **Pridať na plochu** (*Add to Home Screen*).
4. Názov nechajte „English Cards“ a ťuknite **Pridať**.
5. Na ploche sa objaví modrá ikona **EN → SK**. Aplikáciu spúšťajte **vždy z tejto ikony** – beží na celú obrazovku bez lišty Safari a má vlastné úložisko dát.
6. Pri prvom spustení z plochy ju nechajte pár sekúnd otvorenú, aby si service worker stiahol všetky súbory do offline pamäte. Potom funguje aj v režime Lietadlo.

## Offline výslovnosť

Aplikácia používa hlasy nainštalované v iPhone. Aby výslovnosť fungovala kvalitne aj bez internetu:

1. **Nastavenia → Prístupnosť → Hovorený obsah → Hlasy → Angličtina**.
2. V sekcii *Spojené kráľovstvo* stiahnite napr. **Daniel (vylepšený)**; v sekcii *USA* napr. **Samantha (vylepšená)**.
3. V aplikácii: **Nastavenia → Výslovnosť → Vyskúšať hlas**. Ak hlas chýba, aplikácia zobrazí upozornenie.

## Záloha dát

Dáta sú iba v zariadení. Raz za týždeň:

1. **Nastavenia → Záloha a obnova → Stiahnuť kompletnú zálohu (JSON)**.
2. Safari sa opýta, kam súbor uložiť – vyberte **iCloud Drive** (alebo priečinok v aplikácii Súbory).
3. Obnova: **Vybrať súbor zálohy → Zlúčiť** (doplní chýbajúce dáta) alebo **Nahradiť všetko**.

Odporúčame aj ťuknúť na **Požiadať o trvalé úložisko**. iOS môže dáta webových aplikácií, ktoré sa dlho nepoužívajú (cca 7 dní v Safari, pri aplikácii na ploche je to benevolentnejšie), vymazať – pravidelné používanie a zálohy sú najlepšia ochrana.

## Aktualizácie

Po nasadení novej verzie sa pri ďalšom otvorení aplikácie zobrazí lišta **Nová verzia aplikácie → Aktualizovať**. Dáta zostávajú zachované. Nová verzia slovníka sa doplní automaticky; vami upravené kartičky sa neprepíšu.

## Mac

Na Macu otvorte rovnakú adresu v Safari a v menu **Súbor → Pridať do Docku** (macOS Sonoma+), alebo používajte priamo v prehliadači. Dáta medzi iPhonom a Macom sa **nesynchronizujú automaticky** – preneste ich zálohou (export na jednom zariadení, obnova na druhom). Architektúra je pripravená na budúcu synchronizáciu (pozri ARCHITECTURE.md).

## Riešenie problémov

| Problém | Riešenie |
| --- | --- |
| Chýba položka „Pridať na plochu“ | Ste v Chrome/Firefoxe alebo v súkromnom okne – otvorte v bežnom Safari. |
| Aplikácia po offline spustení zobrazí chybu | Otvorte ju raz s internetom, počkajte 10 s a skúste znova. |
| Výslovnosť nefunguje | Skontrolujte tichý režim a hlasitosť; stiahnite anglický hlas podľa návodu vyššie. |
| Stratili sa dáta | Obnovte poslednú zálohu (Nastavenia → Záloha a obnova). |
