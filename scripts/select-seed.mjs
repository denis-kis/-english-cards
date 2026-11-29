// Selects the seed word list from CEFR-J + frequency list and attaches IPA.
// Usage: node scripts/select-seed.mjs <rawDir>
// rawDir must contain: cefrj.csv, g20k.txt, en_US.txt, en_UK.txt
import fs from 'node:fs';
import path from 'node:path';

const rawDir = process.argv[2];
if (!rawDir) { console.error('rawDir required'); process.exit(1); }
const read = (f) => fs.readFileSync(path.join(rawDir, f), 'utf8');

// --- frequency ranks
const freq = new Map();
read('g20k.txt').split(/\r?\n/).forEach((w, i) => { w = w.trim().toLowerCase(); if (w && !freq.has(w)) freq.set(w, i + 1); });

// --- IPA
function loadIpa(file) {
  const m = new Map();
  for (const line of read(file).split(/\r?\n/)) {
    const [w, ipa] = line.split('\t');
    if (!w || !ipa) continue;
    const key = w.trim().toLowerCase();
    if (!m.has(key)) m.set(key, ipa.split(',')[0].trim());
  }
  return m;
}
const ipaUS = loadIpa('en_US.txt');
const ipaUK = loadIpa('en_UK.txt');

// --- CEFR-J
const lines = read('cefrj.csv').split(/\r?\n/).slice(1).filter(Boolean);
const posMap = {
  'noun': 'noun', 'verb': 'verb', 'adjective': 'adjective', 'adverb': 'adverb', 'pronoun': 'pronoun',
  'preposition': 'preposition', 'determiner': 'determiner', 'conjunction': 'conjunction', 'number': 'number',
  'modal auxiliary': 'verb', 'be-verb': 'verb', 'do-verb': 'verb', 'have-verb': 'verb', 'interjection': 'interjection', 'infinitive-to': 'other',
};
const seen = new Set();
const entries = [];
for (const line of lines) {
  const cols = line.split(',');
  if (cols.length < 3) continue;
  let [head, pos, level] = cols;
  head = head.trim();
  // "a.m./A.M./am/AM" -> "a.m."; "colour/color" -> "colour"
  const variants = head.split('/').map(s => s.trim()).filter(Boolean);
  const word = variants[0];
  if (!word || word.startsWith("'") || /^[A-Z]/.test(word) && word.length > 1 && !/^(I|OK|TV|CD|DVD|PC|UK|US|USA|UN)$/.test(word)) continue; // skip proper nouns mostly
  if (!['A1', 'A2', 'B1', 'B2'].includes(level)) continue;
  const p = posMap[pos.trim()] ?? 'other';
  const key = word.toLowerCase() + '|' + p;
  if (seen.has(key)) continue;
  seen.add(key);
  const lw = word.toLowerCase();
  let rank = freq.get(lw) ?? 99999;
  entries.push({ word, pos: p, level, rank, ipaUS: ipaUS.get(lw) ?? '', ipaUK: ipaUK.get(lw) ?? '', variants: variants.length > 1 ? variants.slice(1) : undefined });
}

// Dedupe same word with different POS: keep max 2 POS per word (most frequent levels first)
const byWord = new Map();
for (const e of entries) { const l = byWord.get(e.word.toLowerCase()) ?? []; l.push(e); byWord.set(e.word.toLowerCase(), l); }
const lvlOrder = { A1: 0, A2: 1, B1: 2, B2: 3 };
let selected = [];
for (const [, list] of byWord) {
  list.sort((a, b) => lvlOrder[a.level] - lvlOrder[b.level]);
  // Keep the lowest-level POS; keep a second POS only if also A1/A2 and different (e.g. "work" noun/verb)
  selected.push(list[0]);
  if (list[1] && lvlOrder[list[1].level] <= 1) selected.push(list[1]);
}

const A1 = selected.filter(e => e.level === 'A1');
const A2 = selected.filter(e => e.level === 'A2');
const B1 = selected.filter(e => e.level === 'B1').sort((a, b) => a.rank - b.rank).slice(0, 560);
const B2 = selected.filter(e => e.level === 'B2').sort((a, b) => a.rank - b.rank).slice(0, 260);
const out = [...A1, ...A2, ...B1, ...B2];
out.sort((a, b) => lvlOrder[a.level] - lvlOrder[b.level] || a.rank - b.rank);
out.forEach((e, i) => { e.id = `w${String(i + 1).padStart(4, '0')}`; });

fs.mkdirSync('data/seed', { recursive: true });
fs.writeFileSync('data/seed/words.json', JSON.stringify(out, null, 0));
const stats = { total: out.length, A1: A1.length, A2: A2.length, B1: B1.length, B2: B2.length, withIpaUS: out.filter(e => e.ipaUS).length, withIpaUK: out.filter(e => e.ipaUK).length };
console.log(stats);
