// Bakes the procedural floor and rock textures into WebP files in public/textures/, so the site
// loads ready-made images instead of generating them in the visitor's browser.
//
// It runs the real TypeScript generators (and reads sizes and seeds from src/three/sceneConfig.ts)
// through Vite's module loader, so there is one source of truth. Run it again after changing a
// texture setting or a generator:  npm run bake:textures
//
// Files are written under temporary names and renamed together at the end, so a failure part-way
// never leaves public/textures holding a mismatched set.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { createServer } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputDir = path.join(root, 'public', 'textures');

// Only used to load TypeScript modules, so skip the dev-server extras: no websocket (which clashes with
// a running `npm run dev`) and no dependency scan
const vite = await createServer({
  root,
  appType: 'custom',
  server: { middlewareMode: true, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
  logLevel: 'error',
});

const pending = [];

async function encode(file, pixels, size, channels, webpOptions) {
  const temporary = path.join(outputDir, `${file}.tmp.webp`);
  await sharp(Buffer.from(pixels.buffer, pixels.byteOffset, pixels.byteLength), {
    raw: { width: size, height: size, channels },
  })
    .webp({ effort: 6, ...webpOptions })
    .toFile(temporary);
  pending.push({ temporary, final: path.join(outputDir, file) });
  console.log(`${file}  ${size}x${size}  ${(fs.statSync(temporary).size / 1024).toFixed(0)} KB`);
}

try {
  const { TEXTURES } = await vite.ssrLoadModule('/src/three/sceneConfig.ts');
  const { generateGround } = await vite.ssrLoadModule('/src/three/ground/generateGround.ts');
  const { heightToNormalMap } = await vite.ssrLoadModule('/src/three/ground/heightToNormal.ts');
  const { generateRockDetail } = await vite.ssrLoadModule('/src/three/rock/generateRockDetail.ts');

  fs.mkdirSync(outputDir, { recursive: true });
  const { ground, rock, quality } = TEXTURES;
  const picture = { quality: quality.picture };
  // Normals keep full chroma resolution: the usual 4:2:0 shortcut would blur the directions
  const normal = { quality: quality.normal, smartSubsample: true };

  console.log('Baking the ground...');
  const started = performance.now();
  const floor = generateGround({ size: ground.size, cells: ground.cells, seed: ground.seed });
  console.log(`  generated in ${((performance.now() - started) / 1000).toFixed(1)} s`);
  await encode(path.basename(ground.albedoUrl), floor.albedo, ground.size, 1, picture);
  const normals = heightToNormalMap(floor.height, ground.size, ground.normalStrength);
  await encode(path.basename(ground.normalUrl), normals, ground.size, 3, normal);

  console.log('Baking the rock detail...');
  const detail = generateRockDetail({ size: rock.size, seed: rock.seed });
  await encode(path.basename(rock.url), detail, rock.size, 1, picture);

  // Everything encoded: move the new files into place together
  for (const { temporary, final } of pending) fs.renameSync(temporary, final);
  pending.length = 0;
} finally {
  // After a failure, remove any half-finished temporary files
  for (const { temporary } of pending) fs.rmSync(temporary, { force: true });
  await vite.close();
}
