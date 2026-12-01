// Maths for moving an animation from one skeleton to another and making it loop. Used by
// scripts/merge-animation.mjs, which bakes the result into the character model, so none of this
// ships to visitors. Quaternions are plain [x, y, z, w] tuples, the order glTF and three.js use.
import { Quaternion } from 'three'

export type Quat = readonly [number, number, number, number]

const toQuaternion = (q: Quat): Quaternion => new Quaternion(q[0], q[1], q[2], q[3])

/** The rotation between two orientations, in degrees. A quaternion and its negative are equal. */
export function angleBetween(a: Quat, b: Quat): number {
  const relative = toQuaternion(a).invert().multiply(toQuaternion(b))
  // atan2 stays accurate for tiny angles, where acos of a value near 1 would lose precision
  return ((2 * Math.atan2(Math.hypot(relative.x, relative.y, relative.z), Math.abs(relative.w))) * 180) / Math.PI
}

/**
 * Rotation of a bone on the target skeleton for one frame of the source animation.
 *
 * The two rigs rest in slightly different poses (they were fitted to the same body by different
 * tools), so copying rotations directly would twist the target away from its own rest pose.
 * Instead, take how far the source bone has turned from its own rest (in the bone's own axes) and
 * apply that same turn on top of the target's rest. A source in its rest pose gives the target in
 * its rest pose.
 */
export function retargetRotation(sourceRest: Quat, sourceFrame: Quat, targetRest: Quat): Quat {
  const change = toQuaternion(sourceRest).invert().multiply(toQuaternion(sourceFrame))
  const result = toQuaternion(targetRest).multiply(change).normalize()
  return [result.x, result.y, result.z, result.w]
}

/** Retargets every frame of a flattened track (four numbers per frame). */
export function retargetTrack(sourceRest: Quat, values: ArrayLike<number>, targetRest: Quat): Float32Array {
  const frames = values.length / 4
  const result = new Float32Array(values.length)
  for (let i = 0; i < frames; i++) {
    const frame: Quat = [values[i * 4], values[i * 4 + 1], values[i * 4 + 2], values[i * 4 + 3]]
    result.set(retargetRotation(sourceRest, frame, targetRest), i * 4)
  }
  return result
}

/**
 * Makes the hips play in place: the height keeps its movement (scaled to the target's proportions)
 * while the sideways and forward position is pinned to one spot. Three numbers (x, y, z) per frame.
 */
export function flattenHipsTranslation(
  values: ArrayLike<number>,
  restX: number,
  restZ: number,
  heightScale: number,
): Float32Array {
  if (values.length % 3 !== 0) throw new Error('Hips translation must be whole x, y, z triples')
  const result = new Float32Array(values.length)
  for (let i = 0; i < values.length; i += 3) {
    result[i] = restX
    result[i + 1] = values[i + 1] * heightScale
    result[i + 2] = restZ
  }
  return result
}

/** The biggest jump, in degrees, from the last frame back to the first, over all rotation tracks. */
export function loopMismatch(tracks: readonly Float32Array[]): number {
  let worst = 0
  for (const track of tracks) {
    const last = track.length - 4
    const first: Quat = [track[0], track[1], track[2], track[3]]
    const end: Quat = [track[last], track[last + 1], track[last + 2], track[last + 3]]
    worst = Math.max(worst, angleBetween(first, end))
  }
  return worst
}

/**
 * Turns a clip that does not end where it began into one that loops without a visible jump.
 *
 * The first `blendFrames` frames are dropped, and the last `blendFrames` frames are blended toward
 * them with a rising weight. The last frame then matches the dropped frame just before the new
 * start, so the wrap from end to start steps like any two neighbouring frames. `stride` is the
 * numbers per frame: 4 for rotations (blended along the shortest arc), otherwise plain vectors.
 */
export function crossfadeLoop(values: ArrayLike<number>, stride: number, blendFrames: number): Float32Array {
  const frames = values.length / stride
  if (!Number.isInteger(blendFrames) || blendFrames < 1) throw new Error('The blend needs at least one frame')
  if (blendFrames >= frames) throw new Error('The blend must be shorter than the clip')

  const kept = frames - blendFrames
  const source = Float32Array.from(values)
  const result = new Float32Array(kept * stride)

  for (let j = 0; j < kept; j++) {
    const index = j + blendFrames
    // No blending until the last `blendFrames` frames, then a weight rising from 1/n up to 1
    const weight = Math.max(0, (index - kept + 1) / blendFrames)
    if (weight === 0) {
      result.set(source.subarray(index * stride, (index + 1) * stride), j * stride)
      continue
    }
    const partner = index - kept
    if (stride === 4) {
      // Slerp takes the shortest arc between the two orientations
      new Quaternion()
        .fromArray(source, index * 4)
        .slerp(new Quaternion().fromArray(source, partner * 4), weight)
        .toArray(result, j * 4)
    } else {
      for (let k = 0; k < stride; k++) {
        const from = source[index * stride + k]
        result[j * stride + k] = from + (source[partner * stride + k] - from) * weight
      }
    }
  }
  return result
}
