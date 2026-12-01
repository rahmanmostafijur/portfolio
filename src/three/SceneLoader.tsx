import { PALETTE } from '@/three/sceneConfig'

/** Shown while the 3D chunk downloads. Plain HTML, no three.js, so it appears instantly. */
export default function SceneLoader() {
  return (
    <div
      role="status"
      className="absolute inset-0 flex items-center justify-center gap-3 text-sm text-white/80"
      style={{ backgroundColor: PALETTE.loaderBackground }}
    >
      <span
        aria-hidden
        className="size-4 animate-spin rounded-full border-2 border-white/30 border-t-white motion-reduce:animate-none"
      />
      Loading 3D scene
    </div>
  )
}
