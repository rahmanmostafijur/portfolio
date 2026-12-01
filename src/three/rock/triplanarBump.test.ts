import { ShaderChunk } from 'three'
import { describe, expect, test } from 'vitest'
import { triplanarBumpShader } from '@/three/rock/triplanarBump'

/** The three include lines the patch looks for, as they appear in the stock standard material */
const stockShader = {
  vertexShader: '#include <common>\nvoid main() {\n#include <begin_vertex>\n}',
  fragmentShader: '#include <bumpmap_pars_fragment>\nvoid main() {}',
}

describe('triplanarBumpShader', () => {
  const patched = triplanarBumpShader(stockShader, 1 / 3)

  test('passes the object-space position and normal from the vertex shader to the fragment shader', () => {
    expect(patched.vertexShader).toContain('varying vec3 vTriplanarPosition;')
    expect(patched.vertexShader).toContain('varying vec3 vTriplanarNormal;')
    expect(patched.vertexShader).toContain('vTriplanarPosition = position;')
    expect(patched.vertexShader).toContain('vTriplanarNormal = normal;')
    expect(patched.vertexShader).toContain('#include <common>')
    expect(patched.vertexShader).toContain('#include <begin_vertex>')
  })

  test('declares the same varyings in the fragment shader, which reads them', () => {
    // A varying used but not declared in the fragment shader fails to compile, and the rock disappears
    expect(patched.fragmentShader).toContain('varying vec3 vTriplanarPosition;')
    expect(patched.fragmentShader).toContain('varying vec3 vTriplanarNormal;')
    const declaredAt = patched.fragmentShader.indexOf('varying vec3 vTriplanarPosition;')
    const usedAt = patched.fragmentShader.indexOf('dFdx( vTriplanarPosition )')
    expect(declaredAt).toBeGreaterThanOrEqual(0)
    expect(declaredAt).toBeLessThan(usedAt)
  })

  test('reads the bump map from all three axes instead of from the mesh UVs', () => {
    const { fragmentShader } = patched
    expect(fragmentShader).toContain('bumpMap, p.yz')
    expect(fragmentShader).toContain('bumpMap, p.xz')
    expect(fragmentShader).toContain('bumpMap, p.xy')
    expect(fragmentShader).not.toContain('vBumpMapUv')
    expect(fragmentShader).not.toContain('#include <bumpmap_pars_fragment>')
  })

  test('keeps the stock normal perturbation, which the lighting code calls', () => {
    expect(patched.fragmentShader).toContain('vec3 perturbNormalArb(')
    expect(patched.fragmentShader).toContain('vec2 dHdxy_fwd()')
  })

  test('tiles the texture once per the given number of world units', () => {
    expect(triplanarBumpShader(stockShader, 0.25).fragmentShader).toContain('0.250000')
  })

  test('does not modify the shader it was given', () => {
    const before = JSON.stringify(stockShader)
    triplanarBumpShader(stockShader, 0.5)
    expect(JSON.stringify(stockShader)).toBe(before)
  })

  test('relies on a normal-perturbation function that three.js really ships', () => {
    expect(ShaderChunk.bumpmap_pars_fragment).toContain('vec3 perturbNormalArb(')
  })

  test.each([
    ['a vertex shader without the common include', { ...stockShader, vertexShader: 'void main() {}' }],
    ['a fragment shader without the bump include', { ...stockShader, fragmentShader: 'void main() {}' }],
  ])('refuses %s, so a three.js upgrade that moves the chunks fails loudly', (_label, shader) => {
    expect(() => triplanarBumpShader(shader, 1)).toThrow()
  })

  test.each([0, -1, Number.NaN])('rejects a texture scale of %s', (scale) => {
    expect(() => triplanarBumpShader(stockShader, scale)).toThrow()
  })
})
