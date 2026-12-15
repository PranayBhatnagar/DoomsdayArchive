/** Phones / touch-first devices get a lighter 3D budget (fewer particles, cheaper post-processing). */
export const IS_COMPACT =
  typeof window !== 'undefined' && window.matchMedia('(max-width: 720px), (pointer: coarse)').matches
