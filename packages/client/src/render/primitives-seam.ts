/**
 * The primitives seed seam: the module-scope ref the guarded primitive
 * renderers draw the host's @deepseek-ai/dsh-client-ui-primitives seed from,
 * plus its accessors.
 *
 * The seed is resolved once by the bootstrap (mountCard in plugin.ts) and
 * handed in through setPrimitivesModule. A missing seed is a fallback, not an
 * error: the ref stays null and every renderer draws its native control, so
 * the card renders on a host whose platform table predates the seed.
 * @module dsh-plugin-local-infer/client/render/primitives-seam
 */

// The primitives seed surface the card draws from. A member that is not a
// function (or a missing seed) falls back to the native control.
export interface PrimitivesModule {
  Menu?: unknown
  Button?: unknown
  Checkbox?: unknown
  StateDot?: unknown
  // Forward-looking: the installed primitives seed exports no Progress
  // component, so renderProgressStrip's guard stays a fallback for a future
  // seed. If the seed adds one, the guard picks it up automatically.
  Progress?: unknown
  // The installed primitives seed (0.2.1-alpha.3) exports Tag and
  // TextShimmer, so the renderTag and renderTextShimmer guards pick them up
  // when the host provides the seed; the native fallbacks keep a host without
  // the seed rendering.
  Tag?: unknown
  TextShimmer?: unknown
  // The installed primitives seed (0.2.1-alpha.3) exports Pill, so
  // renderPill's guard picks it up when the host provides the seed; the
  // native fallback keeps a host without the seed rendering.
  Pill?: unknown
  IconChevronDownOutlineRegular?: unknown
  IconRefreshOutlineRegular?: unknown
}

// The seed the bootstrap resolved. It stays null until setPrimitivesModule
// runs, so a render before the bootstrap wired it draws the native controls.
let primitivesRef: PrimitivesModule | null = null

/**
 * setPrimitivesModule hands the bootstrap's resolved primitives seed to the
 * renderers. mountCard calls it after its require of the seed, passing null
 * when the seed is absent (the native-control fallback).
 */
export function setPrimitivesModule(primitives: PrimitivesModule | null): void {
  primitivesRef = primitives
}

/** getPrimitivesModule returns the resolved seed, or null for the fallback. */
export function getPrimitivesModule(): PrimitivesModule | null {
  return primitivesRef
}
