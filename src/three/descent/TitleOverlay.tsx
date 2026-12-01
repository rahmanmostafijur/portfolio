import type { Ref } from 'react'
import { ChevronDown } from 'lucide-react'
import { profile } from '@/data/profile'
import { PALETTE } from '@/three/sceneConfig'

interface TitleOverlayProps {
  /** Lets the render loop fade the title with the camera, without re-rendering this component */
  ref: Ref<HTMLDivElement>
}

/**
 * The name and title, large in the middle of the opening view, over a warm glow. It sits above the
 * canvas and fades out as the camera descends. It is real HTML text, so it stays selectable,
 * translatable and readable by screen readers; it ignores the pointer so scrolling passes through.
 * Both lines come from profile.ts.
 */
export default function TitleOverlay({ ref }: TitleOverlayProps) {
  return (
    <div
      ref={ref}
      className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-6 text-center will-change-[opacity,transform]"
    >
      <div
        aria-hidden
        className="absolute aspect-square w-[min(110vw,1100px)] rounded-full"
        style={{ background: `radial-gradient(closest-side, ${PALETTE.glow}cc, ${PALETTE.glow}55 55%, transparent)` }}
      />
      <h1
        className="relative text-[clamp(3rem,9vw,8.5rem)] leading-[0.95] font-extrabold tracking-tight"
        style={{ color: PALETTE.titleText, textShadow: `0 4px 40px ${PALETTE.titleShadow}` }}
      >
        {profile.name}
      </h1>
      <p
        className="relative mt-5 text-[clamp(0.9rem,2vw,1.6rem)] font-medium tracking-[0.32em] uppercase"
        style={{ color: PALETTE.titleText, textShadow: `0 2px 20px ${PALETTE.titleShadow}` }}
      >
        {profile.title}
      </p>
      <div
        aria-hidden
        className="absolute bottom-8 flex flex-col items-center gap-1 text-xs tracking-[0.3em] uppercase"
        style={{ color: PALETTE.titleText }}
      >
        Scroll
        <ChevronDown className="size-5 animate-bounce motion-reduce:animate-none" />
      </div>
    </div>
  )
}
