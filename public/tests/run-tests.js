/* Run every suite, including legacy scripts that print FAIL without exiting non-zero. */
const fs = require('node:fs'), path = require('node:path'), { spawnSync } = require('node:child_process');
let total = 0, failures = 0;
for (const file of fs.readdirSync(__dirname).filter(f => f.endsWith('.test.js')).sort()) {
  const result = spawnSync(process.execPath, [path.join(__dirname, file)], { encoding: 'utf8', env: { ...process.env, TZ: 'Asia/Jakarta' } });
  const output = (result.stdout || '') + (result.stderr || ''), lines = output.split(/\r?\n/);
  const tap = output.match(/(?:ℹ |# )tests (\d+)/), count = lines.filter(x => x.startsWith('PASS ')).length + (tap ? Number(tap[1]) : 0);
  const bad = result.status !== 0 || lines.some(x => x.startsWith('FAIL ')); total += count;
  console.log((bad ? 'FAIL ' : 'PASS ') + file + ' (' + count + ' tests)');
  if (bad) { failures++; console.error(output); if (result.error) console.error(result.error); }
}
console.log('TOTAL: ' + total + ' tests; ' + failures + ' failed suites.');
if (failures) process.exitCode = 1;
