import { build } from 'esbuild';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { repoDir, releaseDir, standaloneName } from './tools/paths.mjs';

/** Resolve a file in the release tree, independent of the caller's working directory. */
const output = name => join(releaseDir, name);
await mkdir(releaseDir, { recursive: true });
await build({
  absWorkingDir: repoDir, entryPoints: ['src/main.js'], bundle: true, format: 'iife',
  target: 'es2022', charset: 'utf8', outfile: output('app.js'), minify: true, legalComments: 'inline',
});
const files = ['index.html', 'style.css', 'README.md', 'launcher/start.bat', 'launcher/server.cjs'];
await Promise.all(files.map(name => copyFile(join(repoDir, name), output(name.split('/').at(-1)))));
// A copied attachment may retain the Windows read-only attribute. Leave matching assets intact.
const reference = await readFile(join(repoDir, 'assets', 'reference.jpg'));
const current = await readFile(output('reference.jpg')).catch(error => {
  if (error.code !== 'ENOENT') throw error;
  return null;
});
if (!current?.equals(reference)) await writeFile(output('reference.jpg'), reference);
await copyFile(join(repoDir, 'node_modules', 'three', 'LICENSE'), output('THREE-LICENSE.txt'));
const [html, css, js, license] = await Promise.all(
  ['index.html', 'style.css', 'app.js', 'THREE-LICENSE.txt'].map(name => readFile(output(name), 'utf8')),
);
// A single page also works from file:// and inside a folder with non-ASCII characters.
const data = 'data:image/jpeg;base64,' + reference.toString('base64');
/** Replace the directory viewer's external image with the embedded reference. */
const embed = source => source.replaceAll('reference.jpg', data);
const page = embed(html)
  .replace(/<link[^>]*href=["'](?:\.\/)?style\.css["'][^>]*>/i, () => `<style>${css}</style>`)
  .replace(/<script[^>]*src=["'](?:\.\/)?app\.js["'][^>]*><\/script>/i, '')
  .replace('</body>', () => `<!-- ${license} --><script>${embed(js).replaceAll(/<\/script/gi, '<\\/script')}</script></body>`);
if (!page.includes('<style>') || !page.includes('data:image/jpeg;base64,') || !page.includes('<script>')) {
  throw new Error('Standalone resources missing');
}
await writeFile(output(standaloneName), page);
console.log('Offline HTML generated:', output(standaloneName), Buffer.byteLength(page), 'bytes');
