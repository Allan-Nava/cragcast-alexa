'use strict';
// Zips lambda/ into dist/skill.zip, the package AWS Lambda takes. Needs `zip` or `python3`.

const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const out = path.join(root, 'dist', 'skill.zip');
const files = ['index.js', 'package.json', 'config.json', 'areas.json', ...fs.readdirSync(path.join(root, 'lambda/lib')).sort().map((f) => `lib/${f}`)];
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.rmSync(out, { force: true });

const run = (cmd, args) => execFileSync(cmd, args, { cwd: path.join(root, 'lambda'), stdio: ['ignore', 'ignore', 'inherit'] });
try {
  run('zip', ['-q', out, ...files]);
} catch (e) {
  if (e.code !== 'ENOENT') throw e;
  run('python3', ['-c', 'import sys, zipfile\nwith zipfile.ZipFile(sys.argv[1], "w", zipfile.ZIP_DEFLATED) as z:\n    for f in sys.argv[2:]: z.write(f)', out, ...files]);
}
console.log(`${out}: ${files.length} files, ${Math.ceil(fs.statSync(out).size / 1024)} KB`);
