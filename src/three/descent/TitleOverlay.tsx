import type { Ref } from 'react'
import { ChevronDown } from 'lucide-react'
import { profile } from '@/data/profile'
import { PALETTE } from '@/three/sceneConfig'

interface TitleOverlayProps {
  /** Lets the render loop fade the title with the camera, without re-rendering this component */
  ref: Ref<HTMLDivElement>
}

/**
 * The name and title, floating over the centre of the well in the opening view. It sits above the
 * canvas and fades out as the camera descends. It is real HTML text, so it stays selectable,
 * translatable and readable by screen readers; it ignores the pointer so scrolling passes through.
 * Both lines come from profile.ts.
 *
 * There is no backdrop of its own: the rings of screens around it are the first impression, and a
 * glow circle behind the text used to wash them out. The text is sized to sit inside the rings, and a
 * dark shadow keeps it readable over the warm floor.
 */
export default function TitleOverlay({ ref }: TitleOverlayProps) {
  return (
    <div
      ref={ref}
      className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-6 text-center will-change-[opacity,transform]"
    >
      <h1
        className="max-w-[min(38vw,34rem)] text-[clamp(2rem,4.4vw,4.25rem)] leading-[1] font-extrabold tracking-tight"
        style={{ color: PALETTE.titleText, textShadow: PALETTE.titleShadow }}
      >
        {profile.name}
      </h1>
      <p
        className="mt-3 text-[clamp(0.65rem,1.05vw,0.95rem)] font-medium tracking-[0.28em] uppercase"
        style={{ color: PALETTE.titleText, textShadow: PALETTE.titleShadow }}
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
