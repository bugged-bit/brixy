// Adapted from Skiper UI 64: a static gooey filter for BRIXY's state material.
export function SkiperGooeyFilterProvider() {
  return (
    <svg className="skiper-filter-defs" aria-hidden="true" focusable="false">
      <defs>
        <filter id="SkiperGooeyFilter" x="-35%" y="-35%" width="170%" height="170%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="4.4" result="blur" />
          <feColorMatrix
            in="blur"
            mode="matrix"
            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -7"
            result="goo"
          />
          <feBlend in="SourceGraphic" in2="goo" />
        </filter>
      </defs>
    </svg>
  )
}
