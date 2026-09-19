// Run the real compass module against a deterministic host-side Pebble API double.
const { mkdtempSync, rmSync } = require('fs');
const { tmpdir } = require('os');
const { join } = require('path');
const { execFileSync } = require('child_process');
const directory = mkdtempSync(join(tmpdir(), 'rain-radar-compass-'));
try {
  for (const compass of [true, false]) {
    const binary = join(directory, compass ? 'compass' : 'no-compass');
    execFileSync(process.env.CC || 'cc', [
      '-std=c99', '-Wall', '-Wextra', '-Werror', '-Wno-unused-parameter',
      '-Wno-unused-function', '-Wno-unused-variable',
      ...(compass ? ['-DPBL_COMPASS'] : []),
      '-Iscripts/compass-test', 'scripts/compass-test/test.c', '-lm', '-o', binary
    ], { stdio: 'inherit' });
    execFileSync(binary, { stdio: 'inherit' });
  }
} finally {
  rmSync(directory, { recursive: true, force: true });
}
