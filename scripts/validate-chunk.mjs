// node scripts/validate-chunk.mjs NN   (word chunk)  |  node scripts/validate-chunk.mjs phrases-<name>
import fs from 'node:fs';
const arg = process.argv[2];
if (!arg) { console.error('usage: validate-chunk.mjs NN | phrases-<name>'); process.exit(1); }
const isPhrase = arg.startsWith('phrases-');
const outFile = isPhrase ? `data/generated/${arg}.jsonl` : `data/generated/chunk-${arg}.jsonl`;
if (!fs.existsSync(outFile)) { console.error('MISSING output file', outFile); process.exit(1); }
const lines = fs.readFileSync(outFile, 'utf8').split(/\r?\n/).filter(l => l.trim());
const errors = [], warnings = [];
const objs = [];
lines.forEach((l, i) => { try { objs.push(JSON.parse(l)); } catch (e) { errors.push(`line ${i + 1}: invalid JSON (${e.message.slice(0, 60)})`); } });
const CATS = ['core', 'daily', 'travel', 'ship', 'river', 'interview', 'shopping', 'restaurant', 'irregular', 'phrases', 'grammar'];
const POS = ['noun', 'verb', 'adjective', 'adverb', 'pronoun', 'preposition', 'determiner', 'conjunction', 'number', 'interjection', 'phrase', 'other'];
const czech = /[řěů]/;
const ids = new Set();
for (const o of objs) {
  const tag = o.id ?? '?';
  if (!o.id) errors.push('entry without id');
  if (ids.has(o.id)) errors.push(`${tag}: duplicate id`); ids.add(o.id);
  for (const f of ['en', 'sk', 'pron', 'exEn', 'exSk', 'category']) if (typeof o[f] !== 'string' || !o[f].trim()) errors.push(`${tag}: missing ${f}`);
  if (o.sk && czech.test(o.sk)) errors.push(`${tag}: Czech letters in sk "${o.sk}"`);
  if (o.exSk && czech.test(o.exSk)) errors.push(`${tag}: Czech letters in exSk`);
  if (o.sk && o.en && o.sk.trim().toLowerCase() === o.en.trim().toLowerCase()) warnings.push(`${tag}: sk equals en`);
  if (o.category && !CATS.includes(o.category)) errors.push(`${tag}: bad category "${o.category}"`);
  if (isPhrase) {
    if (!POS.includes(o.pos)) errors.push(`${tag}: bad pos "${o.pos}"`);
    if (!['A1', 'A2', 'B1', 'B2'].includes(o.level)) errors.push(`${tag}: bad level "${o.level}"`);
    if (!o.ipa) warnings.push(`${tag}: no ipa`);
  }
  if (o.exEn && o.en) {
    const head = o.en.split(/[\s–-]/)[0].toLowerCase().replace(/[^a-z']/g, '');
    const stem = head.slice(0, Math.max(3, head.length - 2));
    if (head.length >= 3 && !o.exEn.toLowerCase().includes(stem)) warnings.push(`${tag}: exEn may not contain "${o.en}"`);
  }
  if (o.exEn && o.exEn.split(' ').length > 18) warnings.push(`${tag}: exEn too long`);
}
if (!isPhrase) {
  const seed = JSON.parse(fs.readFileSync(`data/seed/chunks/chunk-${arg}.json`, 'utf8'));
  const seedIds = new Set(seed.map(s => s.id));
  for (const s of seed) if (!ids.has(s.id)) errors.push(`${s.id} (${s.word}): missing from output`);
  for (const id of ids) if (!seedIds.has(id)) errors.push(`${id}: not in seed chunk`);
  for (const o of objs) { const s = seed.find(x => x.id === o.id); if (s && o.en !== s.word) errors.push(`${o.id}: en "${o.en}" != seed "${s.word}"`); if (s && s.needIpa && !o.ipa) errors.push(`${o.id}: ipa required`); }
}
console.log(`entries: ${objs.length}`);
if (warnings.length) console.log('WARNINGS (' + warnings.length + '):\n' + warnings.slice(0, 40).join('\n'));
if (errors.length) { console.log('ERRORS (' + errors.length + '):\n' + errors.slice(0, 60).join('\n')); process.exit(2); }
console.log('OK');
