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

import type { ComponentType } from 'react'

// The primitives seed surface the card draws from. A member that is not a
// function (or a missing seed) falls back to the native control.
export interface PrimitivesModule {
  Menu?: unknown
  Button?: unknown
  Checkbox?: unknown
  StateDot?: unknown
  // Forward-looking: the installed primitives seed (0.2.3-alpha.3) exports
  // no Progress component, so renderProgressStrip's guard stays a fallback
  // for a future seed. If the seed adds one, the guard picks it up
  // automatically.
  Progress?: unknown
  // The installed primitives seed (0.2.3-alpha.3) exports Tag and
  // TextShimmer, so the renderTag and renderTextShimmer guards pick them up
  // when the host provides the seed; the native fallbacks keep a host without
  // the seed rendering.
  Tag?: unknown
  TextShimmer?: unknown
  // The installed primitives seed (0.2.3-alpha.3) exports Pill, so
  // renderPill's guard picks it up when the host provides the seed; the
  // native fallback keeps a host without the seed rendering.
  Pill?: unknown
  IconChevronDownOutlineRegular?: unknown
  // The chat-mode row glyphs the composer control draws. The installed
  // primitives seed (0.2.3-alpha.3) exports all four, so a host that provides
  // the seed draws them; a host whose seed does not exports nothing, the
  // member falls back to null, and the control renders its rows and trigger
  // label without a glyph.
  IconCloseCircleFillRegular?: unknown
  IconBranchOutlineRegular?: unknown
  IconClockOutlineRegular?: unknown
  IconFolderOpenOutlineRegular?: unknown
}

// The seed surface the card draws with react.createElement. The host module
// is required at runtime and never statically imported, so each member is
// unknown on the interface and getPrimitivesComponent is the single place a
// member is proven callable.
type SeedComponent = ComponentType<Record<string, unknown>>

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

/**
 * getPrimitivesComponent returns one seed member proven callable, or null
 * when the seed is absent or the member is not a function. Every guarded
 * renderer asks through it, so the typeof guard (a missing seed is a
 * fallback, not an error) lives here once; the renderer draws its native
 * control on null.
 */
export function getPrimitivesComponent(
  name: keyof PrimitivesModule,
): SeedComponent | null {
  const member = primitivesRef?.[name]
  return typeof member === 'function' ? (member as SeedComponent) : null
}
