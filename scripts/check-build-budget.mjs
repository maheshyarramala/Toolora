import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';

const DIST = path.resolve('dist');
const MAX_TOTAL_BYTES = 60 * 1024 * 1024;
const MAX_SINGLE_JS_BYTES = 8 * 1024 * 1024;
const WARN_JS_BYTES = 1024 * 1024;

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(fullPath));
    else files.push(fullPath);
  }
  return files;
}

const files = await walk(DIST);
const rows = await Promise.all(files.map(async (file) => ({
  file: path.relative(DIST, file).replaceAll('\\\\', '/'),
  bytes: (await stat(file)).size,
})));
const total = rows.reduce((sum, row) => sum + row.bytes, 0);
const scripts = rows.filter((row) => /\\.js$/i.test(row.file));
const oversizedScripts = scripts.filter((row) => row.bytes > MAX_SINGLE_JS_BYTES);
const warnings = scripts.filter((row) => row.bytes > WARN_JS_BYTES);

rows.sort((a, b) => b.bytes - a.bytes);
console.log(`Production output: ${(total / 1024 / 1024).toFixed(2)} MiB across ${rows.length} files`);
console.log('Largest production assets:');
for (const row of rows.slice(0, 15)) {
  console.log(`  ${(row.bytes / 1024 / 1024).toFixed(2).padStart(7)} MiB  ${row.file}`);
}
if (warnings.length) {
  console.warn('Large JavaScript chunks (lazy-load or split where practical):');
  for (const row of warnings) console.warn(`  ${(row.bytes / 1024 / 1024).toFixed(2)} MiB  ${row.file}`);
}
if (total > MAX_TOTAL_BYTES) {
  console.error(`Build exceeds the ${MAX_TOTAL_BYTES / 1024 / 1024} MiB production output budget.`);
  process.exitCode = 1;
}
if (oversizedScripts.length) {
  console.error(`JavaScript chunk exceeds the ${MAX_SINGLE_JS_BYTES / 1024 / 1024} MiB per-file budget:`);
  for (const row of oversizedScripts) console.error(`  ${row.file}`);
  process.exitCode = 1;
}
