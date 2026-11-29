// Turns dist-artifact/index.html into a body fragment for hosted previews (the host adds the document skeleton).
import fs from 'node:fs';
const html = fs.readFileSync('dist-artifact/index.html', 'utf8');
const head = html.match(/<head>([\s\S]*?)<\/head>/)?.[1] ?? '';
const body = html.match(/<body>([\s\S]*?)<\/body>/)?.[1] ?? '';
const keep = head.split('\n').filter(l => !/<meta charset|<meta name="viewport"/.test(l)).join('\n');
fs.writeFileSync('dist-artifact/page.html', `${keep}\n${body}`);
console.log(fs.readFileSync('dist-artifact/page.html', 'utf8').slice(0, 1500));
