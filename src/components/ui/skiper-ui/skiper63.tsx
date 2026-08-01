// Adapted from Skiper UI 63: the SVG squircle filter is the product primitive.
export function SquiCircleFilterStatic() {
  return (
    <svg className="skiper-filter-defs" aria-hidden="true" focusable="false">
      <defs>
        <filter id="SkiperSquiCircleFilterLayout" x="-25%" y="-25%" width="150%" height="150%">
          <feGaussianBlur in="SourceGraphic" stdDeviation="3.2" result="blur" />
          <feColorMatrix
            in="blur"
            mode="matrix"
            values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7"
            result="squircle"
          />
          <feBlend in="SourceGraphic" in2="squircle" />
        </filter>
      </defs>
    </svg>
  )
}
