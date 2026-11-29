// Merges seed words (CEFR-J + IPA) with generated translations and phrase sets
// into src/data/vocab.json consumed by the app.
import fs from 'node:fs';
import path from 'node:path';

const seed = JSON.parse(fs.readFileSync('data/seed/words.json', 'utf8'));
const seedById = new Map(seed.map(s => [s.id, s]));
const genDir = 'data/generated';
const files = fs.readdirSync(genDir).filter(f => f.endsWith('.jsonl')).sort();

const out = [];
const problems = [];
const merged = [];
const seenKey = new Map(); // dedupe key en|pos
let wordCount = 0, phraseCount = 0;
for (const f of files) {
  const lines = fs.readFileSync(path.join(genDir, f), 'utf8').split(/\r?\n/).filter(l => l.trim());
  for (const line of lines) {
    let o; try { o = JSON.parse(line); } catch { problems.push(`${f}: bad json`); continue; }
    const isWord = f.startsWith('chunk-');
    const s = isWord ? seedById.get(o.id) : null;
    if (isWord && !s) { problems.push(`${f}: unknown id ${o.id}`); continue; }
    const en = (o.en ?? '').trim();
    const pos = isWord ? s.pos : o.pos;
    const key = `${en.toLowerCase()}|${pos}`;
    if (seenKey.has(key)) {
      const kept = out.find(x => x.id === seenKey.get(key));
      const skWords = (t) => new Set(t.toLowerCase().split(/[\s,;()]+/).filter(w => w.length > 2));
      const a = skWords(kept.sk), b = skWords(o.sk);
      const shared = [...a].some(w => b.has(w));
      if (shared) {
        // same sense: merge – keep the first entry, add the topical category as a tag
        if (o.category !== kept.category && !kept.tags.includes(o.category)) kept.tags.push(o.category);
        merged.push(`${key}: ${o.id} merged into ${kept.id}`);
        continue;
      }
      // different sense (e.g. bridge = most / kapitánsky mostík): keep both
    } else seenKey.set(key, o.id);
    const ipaUK = isWord ? (s.ipaUK || o.ipa || '') : (o.ipa || '');
    const ipaUS = isWord ? (s.ipaUS || o.ipa || '') : '';
    out.push({
      id: o.id,
      en,
      sk: o.sk.trim(),
      pron: o.pron.trim(),
      ipaUK: ipaUK.replace(/^(?!\/)(.*)$/, '/$1').replace(/^\/\/+/, '/').replace(/^([^/].*[^/])$/, '/$1/'),
      ipaUS,
      exEn: o.exEn.trim(),
      exSk: o.exSk.trim(),
      pos,
      level: isWord ? s.level : o.level,
      category: o.category,
      note: (o.note ?? '').trim(),
      tags: [],
      rank: isWord ? s.rank : 99999,
    });
    if (isWord) wordCount++; else phraseCount++;
  }
}
// Fix IPA that lost closing slash
for (const c of out) {
  if (c.ipaUK && !c.ipaUK.endsWith('/')) c.ipaUK += '/';
  if (c.ipaUS && !c.ipaUS.endsWith('/')) c.ipaUS += '/';
}
const lvlOrder = { A1: 0, A2: 1, B1: 2, B2: 3 };
out.sort((a, b) => lvlOrder[a.level] - lvlOrder[b.level] || a.rank - b.rank || a.id.localeCompare(b.id));

const missingWords = seed.filter(s => !out.find(o => o.id === s.id)).length;
fs.mkdirSync('src/data', { recursive: true });
fs.writeFileSync('src/data/vocab.json', JSON.stringify({ version: new Date().toISOString().slice(0, 10), cards: out }));
const byLevel = {}; const byCat = {};
for (const c of out) { byLevel[c.level] = (byLevel[c.level] ?? 0) + 1; byCat[c.category] = (byCat[c.category] ?? 0) + 1; }
console.log({ total: out.length, words: wordCount, phrases: phraseCount, missingSeedWords: missingWords, byLevel, byCat, withIpaUK: out.filter(c => c.ipaUK).length });
console.log('merged duplicates:', merged.length);
if (problems.length) { console.log('PROBLEMS:', problems.length); console.log(problems.slice(0, 30).join('\n')); }
