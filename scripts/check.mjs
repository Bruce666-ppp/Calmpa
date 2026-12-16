import { readFile, readdir, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../',import.meta.url));
const dir=path.join(root,'dist');
async function walk(folder){return (await Promise.all((await readdir(folder,{withFileTypes:true})).map(e=>e.isDirectory()?walk(path.join(folder,e.name)):path.join(folder,e.name)))).flat()}
const files=await walk(dir);
const docs=new Map(await Promise.all(files.filter(f=>f.endsWith('.html')).map(async f=>[f,await readFile(f,'utf8')])));
let refs=0;
for(const [file,html] of docs){
 assert.match(html,/<html lang="en">/i);assert.match(html,/name="viewport"/);assert.equal((html.match(/<h1[ >]/g)||[]).length,1);
 for(const [,href] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
  if(/^(https:|mailto:|data:)/.test(href))continue;
  assert.ok(!/^(?:\/|[a-z]+:)/i.test(href));
  const [target,fragment]=href.split('#');let name=target?path.resolve(path.dirname(file),target):file;
  if(target.endsWith('/'))name=path.join(name,'index.html');
  assert.ok(name.startsWith(dir+path.sep));await access(name);
  if(fragment)assert.ok(docs.get(name)?.includes(`id="${fragment}"`),`${file}: broken anchor ${href}`);refs++;
 }
}
const home=docs.get(path.join(dir,'index.html'));
assert.match(home,/<title>Calmpa — Pause gently\. \| Boyang Wan<\/title>/);
assert.ok(!home.includes('Explore KneeUp')&&!home.includes('ALL PROJECTS'));
assert.ok(!files.some(f=>/kneeup|polyband|torras|contact\.html|contact\.js|wan-boyang|Portfolio\.pdf/.test(path.relative(dir,f))));
const notes = docs.get(path.join(dir, 'documents', 'project-notes.html'));
for (const page of [home, notes]) {
  assert.ok(page.includes('href="https://bruce666-ppp.github.io/Wan/"'), 'Missing portfolio link');
}
for (const anchor of ['prototype', 'experience', 'testing', 'reflection', 'question', 'design', 'resources']) {
  assert.ok(home.includes(`id="${anchor}"`), `Missing project section: ${anchor}`);
}
const originals = {
  'calmpa-poster-final.pdf': '5fb3e1c367eee6c12f74e6a51fb4e107257d476473bd9d3aa307bd7fd3c63dd1',
  'calmpa-technical-excerpt.pdf': '9a26b802ca39b9075f2de505bcf5a842a87146e487c210169fb3514c32b71eb0',
  'calmpa-exhibition-sheet.pdf': 'a82d113aaed7cafe5b6c4671749627a21d8a0542d36966621b04e13b24ebaee4',
};
for (const pdf of ['calmpa-full-report.pdf', ...Object.keys(originals)]) {
  assert.ok(home.includes(`href="documents/${pdf}" target="_blank"`), pdf);
  assert.ok(notes.includes(`href="${pdf}" target="_blank"`), pdf);
  if (originals[pdf]) {
    const data = await readFile(path.join(dir, 'documents', pdf));
    assert.equal(createHash('sha256').update(data).digest('hex'), originals[pdf], pdf);
  }
}
await access(path.join(dir, 'assets/fonts/space-grotesk-OFL.txt'));
const manifest=JSON.parse(await readFile(path.join(root,'calmpa-report-parts/manifest.json'),'utf8'));
const bytes=await readFile(path.join(dir,manifest.output));assert.equal(bytes.length,manifest.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.sha256);
console.log(`PASS: standalone Calmpa only; ${docs.size} HTML pages, ${refs} local references, original report verified; no personal portfolio pages in output.`);
