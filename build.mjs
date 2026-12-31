// Turns src/items/*/*.html into docs/items.js and copies the site. No packages needed: node build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const root = import.meta.dirname, read = f => fs.readFileSync(path.join(root, f), 'utf8');
const HOW = ['tap', 'drag', 'hover', 'hold', 'type', 'scroll', 'watch'];
const kit = read('src/kit.js'), KIT = {};
for (const part of kit.split(/^(?=const \w+ =)/m).slice(1)) KIT[part.match(/^const (\w+)/)[1]] = part.replace(/^\/\/.*$/gm, '').trim();

const items = [], ids = new Set();
for (const cat of fs.readdirSync(path.join(root, 'src/items')).sort()) {
  for (const file of fs.readdirSync(path.join(root, 'src/items', cat)).sort()) {
    const src = read(`src/items/${cat}/${file}`), id = file.replace('.html', '');
    const fail = why => { throw new Error(`${cat}/${file}: ${why}`); };
    const m = src.match(/^<!--\n([\s\S]*?)\n-->\n<style>\n([\s\S]*?)\n<\/style>\n([\s\S]*?)\n(?:<script>\n([\s\S]*?)\n<\/script>\n)?$/);
    if (!m) fail('expected a header comment, <style>, markup, and an optional <script>');
    const meta = Object.fromEntries(m[1].split('\n').map(l => l.split(/:\s*(.*)/s).slice(0, 2)));
    if (!meta.name || !meta.arabic) fail('name and arabic are required');
    if (!HOW.includes(meta.how)) fail(`how must be one of ${HOW.join(', ')}`);
    if (ids.has(id)) fail('this file name is already used');
    ids.add(id);
    items.push({ id, cat, name: meta.name, ar: meta.arabic, how: meta.how, css: m[2], html: m[3], js: m[4] || '' });
  }
}

const list = items.map(({ js, ...i }) => `{...${JSON.stringify(i)},js:${js || 'null'}}`).join(',\n');
const out = path.join(root, 'docs');
fs.rmSync(out, { recursive: true, force: true });
fs.cpSync(path.join(root, 'site'), out, { recursive: true });
fs.writeFileSync(path.join(out, 'items.js'), `// Built by build.mjs from src/. Do not edit.\n${kit}\nconst KIT = ${JSON.stringify(KIT)};\nconst BASE = ${JSON.stringify(read('src/base.css'))};\nconst ITEMS = [\n${list}\n];\n`);
// Each file carries a fingerprint in its address, so a browser never mixes old and new files after an update.
const stamp = f => `${f}?v=${createHash('sha256').update(fs.readFileSync(path.join(out, f))).digest('hex').slice(0, 8)}`;
fs.writeFileSync(path.join(out, 'index.html'), read('site/index.html').replaceAll('{{count}}', items.length).replace(/(?<=(?:src|href)=")[\w.]+(?=")/g, stamp));
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log(`${items.length} items built`);
