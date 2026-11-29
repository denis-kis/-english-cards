import fs from 'node:fs';
const words = JSON.parse(fs.readFileSync('data/seed/words.json', 'utf8'));
const SIZE = 200;
fs.mkdirSync('data/seed/chunks', { recursive: true });
for (const f of fs.readdirSync('data/seed/chunks')) fs.unlinkSync('data/seed/chunks/' + f);
let n = 0;
for (let i = 0; i < words.length; i += SIZE) {
  n++;
  const chunk = words.slice(i, i + SIZE).map(w => ({ id: w.id, word: w.word, pos: w.pos, level: w.level, needIpa: !w.ipaUS }));
  fs.writeFileSync(`data/seed/chunks/chunk-${String(n).padStart(2, '0')}.json`, JSON.stringify(chunk));
}
console.log('chunks:', n, 'words:', words.length);
