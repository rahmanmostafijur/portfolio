// Triplanar bump mapping for the rock, as a rewrite of the stock standard-material shader.
//
// The rock used to take its bump map from UVs projected straight down from above. That is fine on
// the flat top but smears the texture along every slope, and any band in the texture shows as
// parallel stripes when looking down. Triplanar mapping instead projects the texture along each of
// the three axes and blends the three by how squarely the surface faces each one, so the relief
// looks the same from every angle and nothing is stretched.
//
// This works on strings only, with no GPU needed, so it is unit-tested; Rock.tsx applies it from
// the material's onBeforeCompile hook.
import { ShaderChunk } from 'three'

export interface ShaderSources {
  vertexShader: string
  fragmentShader: string
}

/** How sharply the projections separate: higher keeps each to the faces that point at its axis */
const BLEND_SHARPNESS = 4

const COMMON_INCLUDE = '#include <common>'
const BEGIN_VERTEX_INCLUDE = '#include <begin_vertex>'
const BUMP_INCLUDE = '#include <bumpmap_pars_fragment>'

/** Where the stock chunk's own normal perturbation starts: this part is kept as it is */
const PERTURB_START = 'vec3 perturbNormalArb('

function requireInclude(source: string, include: string): void {
  if (!source.includes(include)) {
    throw new Error(`The shader no longer contains "${include}"; the triplanar rock bump needs updating for this three.js version`)
  }
}

/** A GLSL float literal: always has a decimal point, which GLSL requires */
const glslFloat = (value: number): string => value.toFixed(6)

/**
 * Replaces the standard material's bump lookup (which reads the mesh UVs) with a triplanar one that
 * reads the object-space position and normal. `textureScale` is how many times the texture repeats
 * per world unit (1 / uvScale). The rock is only ever translated, so object space is world space.
 * Returns new sources; the ones passed in are left alone.
 */
export function triplanarBumpShader(shader: ShaderSources, textureScale: number): ShaderSources {
  if (!(textureScale > 0)) throw new Error('The triplanar texture scale must be positive')
  requireInclude(shader.vertexShader, COMMON_INCLUDE)
  requireInclude(shader.vertexShader, BEGIN_VERTEX_INCLUDE)
  requireInclude(shader.fragmentShader, BUMP_INCLUDE)

  const stockBump = ShaderChunk.bumpmap_pars_fragment
  const perturbStart = stockBump.indexOf(PERTURB_START)
  const perturbEnd = stockBump.lastIndexOf('#endif')
  if (perturbStart === -1 || perturbEnd < perturbStart) {
    throw new Error('three.js changed its bump map shader; the triplanar rock bump needs updating')
  }
  const stockPerturb = stockBump.slice(perturbStart, perturbEnd)
  const scale = glslFloat(textureScale)

  const vertexShader = shader.vertexShader
    .replace(COMMON_INCLUDE, `${COMMON_INCLUDE}\nvarying vec3 vTriplanarPosition;\nvarying vec3 vTriplanarNormal;`)
    .replace(BEGIN_VERTEX_INCLUDE, `${BEGIN_VERTEX_INCLUDE}\nvTriplanarPosition = position;\nvTriplanarNormal = normal;`)

  // The varyings are declared outside the #ifdef, matching the vertex shader, which writes them always
  const triplanarBump = /* glsl */ `
varying vec3 vTriplanarPosition;
varying vec3 vTriplanarNormal;
#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;

	// Height at a point: the texture projected along x, y and z, weighted by how much the surface faces each
	float triplanarHeight( vec3 p, vec3 weights ) {
		return weights.x * texture2D( bumpMap, p.yz * ${scale} ).x
			+ weights.y * texture2D( bumpMap, p.xz * ${scale} ).x
			+ weights.z * texture2D( bumpMap, p.xy * ${scale} ).x;
	}

	// Same job and same result shape as the stock dHdxy_fwd, but stepping through object space
	vec2 dHdxy_fwd() {
		vec3 weights = pow( abs( normalize( vTriplanarNormal ) ), vec3( ${glslFloat(BLEND_SHARPNESS)} ) );
		weights /= weights.x + weights.y + weights.z;

		vec3 dPdx = dFdx( vTriplanarPosition );
		vec3 dPdy = dFdy( vTriplanarPosition );

		float Hll = bumpScale * triplanarHeight( vTriplanarPosition, weights );
		float dBx = bumpScale * triplanarHeight( vTriplanarPosition + dPdx, weights ) - Hll;
		float dBy = bumpScale * triplanarHeight( vTriplanarPosition + dPdy, weights ) - Hll;
		return vec2( dBx, dBy );
	}

	${stockPerturb}
#endif
`
  const fragmentShader = shader.fragmentShader.replace(BUMP_INCLUDE, triplanarBump)

  return { vertexShader, fragmentShader }
}
