// Compresses a character model for the web: Meshopt-compressed geometry and WebP textures capped
// at 1024 px. Writes the result to public/models/character.glb, where the site loads it from.
//
// Usage: npm run optimize:model -- path/to/source.glb
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = path.join(root, 'public', 'models', 'character.glb');
const cli = path.join(root, 'node_modules', '@gltf-transform', 'cli', 'bin', 'cli.js');

const input = process.argv[2];
if (!input) {
  console.error('Usage: npm run optimize:model -- path/to/source.glb');
  process.exit(1);
}

// npm runs scripts from the project root; INIT_CWD is the folder the command was typed in,
// so a relative path means what the person expects
const inputPath = path.resolve(process.env.INIT_CWD ?? process.cwd(), input);
if (!fs.existsSync(inputPath)) {
  console.error(`Source model not found: ${inputPath}`);
  process.exit(1);
}
// Windows paths are not case-sensitive, so compare them in lower case there
const samePath = (a, b) => (process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b);
if (samePath(inputPath, output)) {
  console.error('The source must not be public/models/character.glb itself; keep your original elsewhere.');
  process.exit(1);
}

fs.mkdirSync(path.dirname(output), { recursive: true });
// Written under a temporary name and renamed at the end, so an interrupted run never leaves a
// truncated model where the site loads it from
const temporary = path.join(path.dirname(output), 'character.tmp.glb');
const result = spawnSync(
  process.execPath,
  [cli, 'optimize', inputPath, temporary, '--compress', 'meshopt', '--texture-compress', 'webp', '--texture-size', '1024'],
  { stdio: 'inherit' },
);
if (result.error) console.error(result.error.message);
if (result.status !== 0) {
  fs.rmSync(temporary, { force: true });
  console.error('Optimising the model failed.');
  process.exit(result.status ?? 1);
}
fs.renameSync(temporary, output);

const kilobytes = (file) => (fs.statSync(file).size / 1024).toFixed(0);
console.log(`${kilobytes(inputPath)} KB -> ${kilobytes(output)} KB  (${path.relative(root, output)})`);
