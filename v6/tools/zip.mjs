// Packs the handover ZIP:   npm run zip   →   dist/3dprintcraft-v6.zip
// Contains the built site, source, tools, docs, test report and screenshots, so it can be served
// as is or rebuilt with `npm install && npm run build`. Leaves out node_modules, test output and the
// original photos (assets/img/src, 16 MB; the served WebP copies are included).
// Uses tar.exe, which ships with Windows 10 and later and writes ZIP files with -a.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'dist');
const zip = path.join(OUT, '3dprintcraft-v6.zip');
fs.mkdirSync(OUT, { recursive: true });
fs.rmSync(zip, { force: true });

// Windows' own bsdtar writes ZIPs. Git Bash puts GNU tar first on PATH, which cannot write ZIPs and
// reads "C:" in a path as a remote host, so name the Windows one explicitly and pass relative paths.
const sysTar = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe');
const TAR = fs.existsSync(sysTar) ? sysTar : 'tar';
const rel = path.relative(ROOT, zip);

const EXCLUDE = ['node_modules', 'dist', 'test-results', 'assets/img/src', '.git'];
const entries = fs.readdirSync(ROOT).filter(n => !EXCLUDE.includes(n));
execFileSync(TAR, ['-a', '-c', '-f', rel, ...EXCLUDE.flatMap(e => ['--exclude', e]), ...entries], { cwd: ROOT, stdio: 'inherit' });

const listing = execFileSync(TAR, ['-t', '-f', rel], { cwd: ROOT, encoding: 'utf8' }).trim().split(/\r?\n/);
const bad = listing.filter(f => /node_modules|assets\/img\/src|test-results|\.env/.test(f));
console.log(`zip: ${path.relative(ROOT, zip)} — ${listing.length} entries, ${(fs.statSync(zip).size / 1048576).toFixed(1)} MB`);
if (bad.length) { console.log('✗ unexpected entries:', bad.slice(0, 5)); process.exit(1); }
