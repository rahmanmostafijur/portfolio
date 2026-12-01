// Bakes the procedural floor and rock textures into WebP files in public/textures/, so the site
// loads ready-made images instead of generating them in the visitor's browser.
//
// It runs the real TypeScript generators (and reads sizes and seeds from src/three/sceneConfig.ts)
// through Vite's module loader, so there is one source of truth. Run it again after changing a
// texture setting or a generator:  npm run bake:textures
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { createServer } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputDir = path.join(root, 'public', 'textures');

const vite = await createServer({
  root,
  appType: 'custom',
  server: { middlewareMode: true },
  logLevel: 'error',
});

async function writeWebp(file, pixels, size, channels, quality) {
  const target = path.join(outputDir, file);
  await sharp(Buffer.from(pixels.buffer, pixels.byteOffset, pixels.byteLength), {
    raw: { width: size, height: size, channels },
  })
    .webp({ quality, effort: 6 })
    .toFile(target);
  console.log(`${file}  ${size}x${size}  ${(fs.statSync(target).size / 1024).toFixed(0)} KB`);
}

try {
  const { TEXTURES } = await vite.ssrLoadModule('/src/three/sceneConfig.ts');
  const { generateGround } = await vite.ssrLoadModule('/src/three/ground/generateGround.ts');
  const { heightToNormalMap } = await vite.ssrLoadModule('/src/three/ground/heightToNormal.ts');
  const { generateRockDetail } = await vite.ssrLoadModule('/src/three/rock/generateRockDetail.ts');

  fs.mkdirSync(outputDir, { recursive: true });
  const { ground, rock, quality } = TEXTURES;

  console.log('Baking the ground...');
  const started = performance.now();
  const floor = generateGround({ size: ground.size, cells: ground.cells, seed: ground.seed });
  console.log(`  generated in ${((performance.now() - started) / 1000).toFixed(1)} s`);
  await writeWebp(path.basename(ground.albedoUrl), floor.albedo, ground.size, 1, quality);
  const normals = heightToNormalMap(floor.height, ground.size, ground.normalStrength);
  await writeWebp(path.basename(ground.normalUrl), normals, ground.size, 3, quality);

  console.log('Baking the rock detail...');
  const detail = generateRockDetail({ size: rock.size, seed: rock.seed });
  await writeWebp(path.basename(rock.url), detail, rock.size, 1, quality);
} finally {
  await vite.close();
}
