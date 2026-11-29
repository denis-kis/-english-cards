# Word chunk generation prompt (used for subagents)

You are a careful Slovak–English lexicographer preparing flashcards for a Slovak adult learner (level A1→B1, has dyslexia; works on a river cruise ship). Project root: /home/user/english-cards.

INPUT: data/seed/chunks/chunk-NN.json — JSON array of {id, word, pos, level, needIpa}.
OUTPUT: data/generated/chunk-NN.jsonl — JSON Lines, exactly ONE JSON object per line, one per input entry, same order. No markdown fences, no comments, no blank lines, no trailing commas.

Fields per object:
- "id": copied from input.
- "en": the headword EXACTLY as the input "word" string.
- "sk": Slovak translation for the given part of speech ("pos"). Most common meaning first; up to 3 meanings separated by ", ". Verbs → infinitive (e.g. "work"/verb → "pracovať"); nouns → singular. For function words / grammar words add a short clarification in parentheses, e.g. "the" → "ten, tá, to (určitý člen)"; "to" (pos other) → "(neurčitok: to go = ísť)". Must be Slovak, NOT Czech (never use ř, ě, ů; use ľ, ť, ô, ä where Slovak does).
- "pron": approximate pronunciation for a Slovak reader using Slovak letters only, no IPA, no stress marks. Conventions: long vowels á/é/í/ó/ú ("car" → "kár"), "th" written as "th" ("think" → "think", "the" → "dö"), /ɜː/ and stressed schwa → "ö" ("work" → "wörk", "bird" → "börd"), unstressed schwa → "e", /æ/ → "e" or "ä" ("cat" → "kät"), /ʃ/ → "š", /tʃ/ → "č", /dʒ/ → "dž", /ʒ/ → "ž", /w/ → "w", /eɪ/ → "ej", /aɪ/ → "aj", /əʊ/ → "ou", /aʊ/ → "au", /ɔɪ/ → "oj". Example: "beautiful" → "bjútiful", "business" → "biznis", "water" → "wótr".
- "ipa": required ONLY when input needIpa is true (multi-word items): British English IPA with slashes, e.g. "/ˌɡʊd ˈmɔːnɪŋ/". Otherwise omit the field.
- "exEn": ONE natural, simple example sentence (A1–A2 grammar, 5–12 words) that contains the headword (an inflected form is fine, e.g. "went" for "go"). The sentence should show the meaning given in "sk". Prefer everyday / travel / ship-work contexts when natural.
- "exSk": natural Slovak translation of exEn.
- "category": one of core | daily | travel | ship | river | interview | shopping | restaurant | grammar. Default "core". Use a topical one only when the word clearly belongs to it (e.g. "ticket" → travel, "menu" → restaurant, "deck" → ship, "interview" → interview, "price" → shopping, "hello" → daily, "should" → grammar).
- "note": OPTIONAL short Slovak usage note (≤ 80 chars), only when genuinely useful (false friends, irregular plurals, grammar hints).

Quality rules: translations must be accurate for the given POS and level; avoid rare meanings; escape double quotes inside strings as \"; keep every string on one line.

WORKFLOW:
1. Read the input chunk file.
2. Write the complete output file with the Write tool.
3. Run: cd /home/user/english-cards && node scripts/validate-chunk.mjs NN
4. Fix every ERROR (and review WARNINGS — fix when real) by editing the output file, re-run until it prints "OK".
5. Do not create or modify any other file. Reply with one line: number of entries written and validator status.
