// Adds a Mixamo animation (an FBX exported without skin) to the character model as its looping
// idle clip, then compresses the result into public/models/character.glb.
//
// Source files stay in source-models/ (ignored by git):
//   character-original.glb   the avatar as exported (kept untouched)
//   <a Mixamo clip>.fbx      named by CHARACTER_ANIMATION.sourceFile in src/three/sceneConfig.ts
//                            (or by the first command-line argument)
//   character-idle.glb       the avatar with the clip merged in (written here, then compressed)
//
// What it does to the clip:
//  - matches bones by name and reports anything that does not match
//  - retargets rotations relative to each skeleton's own rest pose (see src/three/character/retarget.ts)
//  - makes it play in place: hips keep their height and rotation, but not their drift across the floor
//  - checks whether the end matches the start and, if not, blends the end into the start
//
// Usage:  npm run build:character [-- other-clip.fbx]
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { createServer } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceDir = path.join(root, 'source-models');
const originalModel = path.join(sourceDir, 'character-original.glb');
const mergedModel = path.join(sourceDir, 'character-idle.glb');

/** Half a second of blending when the clip does not loop on its own */
const BLEND_FRAMES = 15;
const LOOP_TOLERANCE_DEGREES = 3;
const LOOP_HEIGHT_TOLERANCE = 0.01;

if (!fs.existsSync(originalModel)) {
  console.error(`Missing source file: ${originalModel}`);
  process.exit(1);
}

// Only used to load TypeScript modules, so skip the dev-server extras: no websocket (which clashes with
// a running `npm run dev`) and no dependency scan
const vite = await createServer({
  root,
  appType: 'custom',
  server: { middlewareMode: true, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
  logLevel: 'error',
});

try {
  // Which FBX to merge, and what to call the clip, come from CHARACTER_ANIMATION in sceneConfig.ts, so
  // swapping the idle is one edit there. A file name on the command line overrides it for one run.
  const { CHARACTER_ANIMATION } = await vite.ssrLoadModule('/src/three/sceneConfig.ts');
  const CLIP_NAME = CHARACTER_ANIMATION.clipName;
  const animationFile = path.join(sourceDir, process.argv[2] ?? CHARACTER_ANIMATION.sourceFile);
  if (!fs.existsSync(animationFile)) {
    console.error(`Missing source file: ${animationFile}`);
    process.exit(1);
  }
  console.log(`Merging ${path.relative(root, animationFile)} as the "${CLIP_NAME}" clip`);

  const retarget = await vite.ssrLoadModule('/src/three/character/retarget.ts');
  const { FBXLoader } = await import(
    pathToFileURL(path.join(root, 'node_modules', 'three', 'examples', 'jsm', 'loaders', 'FBXLoader.js')).href
  );

  // Read the avatar, and the animation with its own skeleton
  const io = new NodeIO();
  const document = await io.read(originalModel);
  const nodes = new Map(document.getRoot().listNodes().map((node) => [node.getName(), node]));
  const joints = new Set(document.getRoot().listSkins().flatMap((skin) => skin.listJoints().map((j) => j.getName())));

  const bytes = fs.readFileSync(animationFile);
  const fbx = new FBXLoader().parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const fbxBones = new Map();
  fbx.traverse((object) => {
    if (object.isBone) fbxBones.set(object.name, object);
  });
  const clip = fbx.animations[0];
  if (!clip) throw new Error('The FBX contains no animation');

  // Sort the clip's tracks by bone, and report what does and does not map onto the avatar
  const rotationTracks = new Map();
  let hipsPosition = null;
  const unmappedTracks = [];
  for (const track of clip.tracks) {
    const [boneName, property] = track.name.split('.');
    // Only skeleton joints that exist in both files can be animated; anything else is reported
    if (!joints.has(boneName) || !fbxBones.has(boneName)) {
      unmappedTracks.push(track.name);
      continue;
    }
    if (property === 'quaternion') rotationTracks.set(boneName, track);
    else if (property === 'position' && boneName === 'Hips') hipsPosition = track;
    else unmappedTracks.push(track.name);
  }
  if (!hipsPosition) throw new Error('The clip has no Hips position track');

  const jointsWithoutTrack = [...joints].filter((name) => !rotationTracks.has(name));
  const fbxOnlyBones = [...fbxBones.keys()].filter((name) => !nodes.has(name));
  console.log(`Bones animated: ${rotationTracks.size} of ${joints.size} skeleton joints in the avatar`);
  console.log(`Clip tracks with no match in the avatar (skipped): ${unmappedTracks.join(', ') || 'none'}`);
  console.log(`Avatar joints without an animation track: ${jointsWithoutTrack.join(', ') || 'none'}`);
  console.log(`FBX-only bones (no counterpart in the avatar, ignored): ${fbxOnlyBones.join(', ') || 'none'}`);

  // One shared time axis serves every track. A bone that never moves is stored with a single
  // keyframe, so repeat that value for every frame; any other count would be a real mismatch.
  const frameCount = hipsPosition.times.length;
  const fullTrack = (name, track) => {
    if (track.times.length === frameCount) return track.values;
    if (track.times.length !== 1) {
      throw new Error(`Track ${name} has ${track.times.length} keyframes; expected ${frameCount} or 1`);
    }
    return Float32Array.from({ length: frameCount * 4 }, (_, i) => track.values[i % 4]);
  };
  const constantBones = [...rotationTracks].filter(([, track]) => track.times.length === 1).map(([name]) => name);
  console.log(`Bones that never move in the clip (single keyframe, repeated): ${constantBones.join(', ') || 'none'}`);

  // Retarget every rotation, relative to each skeleton's own rest pose
  const retargeted = new Map();
  for (const [name, track] of rotationTracks) {
    const sourceRest = fbxBones.get(name).quaternion.toArray();
    const targetRest = nodes.get(name).getRotation();
    retargeted.set(name, retarget.retargetTrack(sourceRest, fullTrack(name, track), targetRest));
  }

  // In place: keep the hips' height, scaled to the avatar's proportions, and pin x and z
  const hips = nodes.get('Hips');
  const [restX, restY, restZ] = hips.getTranslation();
  const heightScale = restY / fbxBones.get('Hips').position.y;
  // The two rigs were fitted to the same body, so their hips heights must be close; anything else
  // means a units mismatch that would silently put the character underground or in the air
  if (!Number.isFinite(heightScale) || heightScale < 0.5 || heightScale > 2) {
    throw new Error(`Hips height ratio ${heightScale} looks wrong; check the units of the two files`);
  }
  let hipsTranslation = retarget.flattenHipsTranslation(hipsPosition.values, restX, restZ, heightScale);
  console.log(`Hips height scale (avatar / FBX rig): ${heightScale.toFixed(4)}; horizontal travel removed`);

  // Does the clip loop on its own? If not, blend the end into the start
  const rotationMismatch = retarget.loopMismatch([...retargeted.values()]);
  const heightMismatch = Math.abs(hipsTranslation[hipsTranslation.length - 2] - hipsTranslation[1]);
  const needsBlend = rotationMismatch > LOOP_TOLERANCE_DEGREES || heightMismatch > LOOP_HEIGHT_TOLERANCE;
  console.log(
    `Loop check: end differs from start by ${rotationMismatch.toFixed(2)} degrees and ${(heightMismatch * 1000).toFixed(1)} mm of hips height`,
  );

  // Use the clip's own keyframe times (starting from zero), so a clip made at another frame rate plays at the right speed
  let times = Float32Array.from(hipsPosition.times, (time) => time - hipsPosition.times[0]);
  if (needsBlend) {
    for (const [name, values] of retargeted) retargeted.set(name, retarget.crossfadeLoop(values, 4, BLEND_FRAMES));
    hipsTranslation = retarget.crossfadeLoop(hipsTranslation, 3, BLEND_FRAMES);
    times = times.slice(0, frameCount - BLEND_FRAMES);
    console.log(`Not seamless: blended the last ${BLEND_FRAMES} frames into the start (${times.length} frames, ${times[times.length - 1].toFixed(2)} s)`);
  } else {
    console.log('Already loops seamlessly: no blending needed');
  }

  // Write the clip into the model
  const buffer = document.getRoot().listBuffers()[0];
  const accessor = (type, array) => document.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  const timeAccessor = accessor('SCALAR', times);
  const animation = document.createAnimation(CLIP_NAME);
  const addChannel = (node, path, output) => {
    const sampler = document
      .createAnimationSampler()
      .setInput(timeAccessor)
      .setOutput(accessor(path === 'rotation' ? 'VEC4' : 'VEC3', output))
      .setInterpolation('LINEAR');
    animation.addSampler(sampler);
    animation.addChannel(document.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(sampler));
  };
  for (const [name, values] of retargeted) addChannel(nodes.get(name), 'rotation', values);
  addChannel(hips, 'translation', hipsTranslation);

  // Written under a temporary name and renamed, so an interrupted run never leaves a truncated model
  const temporaryModel = path.join(sourceDir, 'character-idle.tmp.glb');
  await io.write(temporaryModel, document);
  fs.renameSync(temporaryModel, mergedModel);
  console.log(`Merged: ${path.relative(root, mergedModel)} (${(fs.statSync(mergedModel).size / 1024).toFixed(0)} KB)`);
} finally {
  await vite.close();
}

// Compress the merged model into the file the site serves
const optimized = spawnSync(process.execPath, [path.join(root, 'scripts', 'optimize-model.mjs'), mergedModel], {
  stdio: 'inherit',
});
process.exit(optimized.status ?? 1);
