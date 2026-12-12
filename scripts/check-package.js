'use strict';
const { execFileSync } = require('node:child_process');
const { SEA_FILES } = require('../src/web/assets');

// Use the npm CLI that launched this script, including on Windows.
const [pack] = JSON.parse(execFileSync(process.execPath, [
    process.env.npm_execpath, 'pack', '--dry-run', '--json', '--ignore-scripts',
], { encoding: 'utf8' }));
const paths = new Set(pack.files.map((file) => file.path));
for (const file of ['src/cli.js', 'src/splitter.js', ...Object.values(SEA_FILES)]) {
    if (!paths.has(file)) throw new Error('npm package missing ' + file);
}
console.log('Verified npm entry points and all browser assets.');
