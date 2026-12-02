import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { BANNER_STYLE } from '../src/render/02-components/VerdictBanner.tsx'
import { WARNING_BANNER_STYLE } from '../src/render/02-components/GuidelineBanner.tsx'
import { SEGMENT_COLORS } from '../src/render/02-components/Meter.tsx'
import { HELP_BUTTON_STYLE } from '../src/render/01-atoms/CircleButton.tsx'
import { INLINE_WARNING_STYLE } from '../src/render/01-atoms/InlineWarning.tsx'
import { clampPercent } from '../src/render/01-atoms/ProgressStrip.tsx'
import {
  BUTTON_BASE,
  COMPACT_RADIUS,
  DANGER_GHOST_BUTTON,
  GHOST_BUTTON,
  PRIMARY_BUTTON,
  SUDO_STATE_LABEL_COLOR,
  TOKEN_ACCENT,
  TOKEN_BG_MODULE,
  TOKEN_BG_TERTIARY,
  TOKEN_FILL_ACCENT,
  TOKEN_FILL_ERROR,
  TOKEN_FILL_LAYER_1,
  TOKEN_FILL_SUCCESS,
  TOKEN_FILL_WARNING,
  TOKEN_LABEL_CAPTION,
  TOKEN_LABEL_ERROR,
  TOKEN_LABEL_SECONDARY,
  TOKEN_LABEL_SUCCESS,
  TOKEN_LABEL_TERTIARY,
  TOKEN_LABEL_WARNING,
} from '../src/render/00-global/tokens.ts'

describe('client render styles (render/00-global/tokens.ts, render/01-atoms, and render/02-components)', () => {
  it('pins the meter segment palette', () => {
    expect(SEGMENT_COLORS).toEqual({
      weights: '#4f8ff7',
      kv: '#34c38f',
      overhead: '#14b8a6',
      workspace: '#b07ff7',
      free: '#d9d9d9',
      reserve: '#1c1c1c',
    })
  })

  it('paints the verdict banner red only for an over budget', () => {
    const over = BANNER_STYLE('over')
    expect(over.background).toBe(TOKEN_FILL_ERROR)
    expect(over.color).toBe(TOKEN_LABEL_ERROR)
    for (const status of ['fits', 'tight', 'not-measured']) {
      const style = BANNER_STYLE(status)
      expect(style.background).toBe(TOKEN_FILL_WARNING)
      expect(style.color).toBe(TOKEN_LABEL_WARNING)
    }
  })

  it('paints the warning banner per tone', () => {
    expect(WARNING_BANNER_STYLE('red').background).toBe(TOKEN_FILL_ERROR)
    expect(WARNING_BANNER_STYLE('amber').background).toBe(TOKEN_FILL_WARNING)
    const neutral = WARNING_BANNER_STYLE('neutral')
    expect(neutral.background).toBe(TOKEN_BG_MODULE)
    expect(neutral.color).toBe('inherit')
  })

  it('paints the inline warning per tone', () => {
    expect(INLINE_WARNING_STYLE('red').color).toBe(TOKEN_LABEL_ERROR)
    expect(INLINE_WARNING_STYLE('amber').color).toBe(TOKEN_LABEL_WARNING)
    expect(INLINE_WARNING_STYLE('neutral').color).toBe(TOKEN_LABEL_TERTIARY)
  })

  it('paints the sudo wait control label with the state-warn token pair', () => {
    // The label color is the shared warning chain itself: that chain leads
    // with the defined state-warn step, so a host with the family renders
    // its light/dark warn color first. The chain's exact string is pinned
    // in the vocabulary spec below.
    expect(SUDO_STATE_LABEL_COLOR).toBe(TOKEN_LABEL_WARNING)
  })

  it('paints the help button as an accent fill when active', () => {
    const active = HELP_BUTTON_STYLE(true)
    expect(active.background).toBe(TOKEN_ACCENT)
    expect(active.color).toBe('#fff')
    const inactive = HELP_BUTTON_STYLE(false)
    expect(inactive.background).toBe('transparent')
    expect(inactive.color).toBe(TOKEN_LABEL_SECONDARY)
  })

  it('derives the button variants from the shared base', () => {
    for (const variant of [GHOST_BUTTON, PRIMARY_BUTTON]) {
      expect(variant.padding).toBe(BUTTON_BASE.padding)
      expect(variant.borderRadius).toBe(BUTTON_BASE.borderRadius)
      expect(variant.cursor).toBe(BUTTON_BASE.cursor)
    }
    expect(GHOST_BUTTON.background).toBe('transparent')
    expect(PRIMARY_BUTTON.border).toBe('none')
  })

  it('paints the danger ghost with the error label over the inherited color', () => {
    // The spread order is the contract: the error color must win over
    // GHOST_BUTTON's color: 'inherit' or the Logs controls paint inherited.
    expect(DANGER_GHOST_BUTTON.color).toBe(TOKEN_LABEL_ERROR)
    expect(GHOST_BUTTON.color).toBe('inherit')
    expect(DANGER_GHOST_BUTTON.border).toBe(BUTTON_BASE.border)
    expect(DANGER_GHOST_BUTTON.background).toBe('transparent')
  })

  it('clamps the progress percent to the 0-100 range the strip spans', () => {
    expect(clampPercent(42)).toBe(42)
    expect(clampPercent(150)).toBe(100)
    expect(clampPercent(-5)).toBe(0)
  })
})

describe('the token vocabulary (render/00-global/tokens.ts)', () => {
  it('pins every token read to its theme-defined family chain', () => {
    // The exact-string pins on the constant values themselves: an edit to a
    // chain fails here. Each chain leads with the family the installed theme
    // defines (so its light/dark pair renders) and nests the pre-family
    // alias or literal a pre-family host still resolves; the leads were
    // measured against the installed dsh-client-ui-theme package lib.
    expect(TOKEN_ACCENT).toBe(
      'var(--dsw-alias-state-business-primary, var(--dsw-alias-accent, #0a84ff))',
    )
    expect(TOKEN_LABEL_SECONDARY).toBe('var(--dsw-alias-label-secondary, rgba(0,0,0,0.55))')
    expect(TOKEN_LABEL_TERTIARY).toBe('var(--dsw-alias-label-tertiary, rgba(127,127,127,0.8))')
    // The caption step the host's composer triggers paint their chevrons
    // with; the tertiary chain is the pre-caption fallback.
    expect(TOKEN_LABEL_CAPTION).toBe(
      'var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary, rgba(127,127,127,0.8)))',
    )
    expect(TOKEN_LABEL_ERROR).toBe(
      'var(--dsw-alias-state-error-primary, var(--dsw-alias-label-error, #ff3b30))',
    )
    expect(TOKEN_LABEL_WARNING).toBe(
      'var(--dsw-alias-state-warn-primary, var(--dsw-alias-label-warning, #ff9f0a))',
    )
    expect(TOKEN_LABEL_SUCCESS).toBe(
      'var(--dsw-alias-state-success-primary, var(--dsw-alias-label-success, #34c38f))',
    )
    // The state fills carry no legacy fallback: each mixes a percentage of
    // the defined state primary with transparent (the host Tag tone recipe),
    // a mode-derived value.
    expect(TOKEN_FILL_ERROR).toBe(
      'color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent)',
    )
    expect(TOKEN_FILL_WARNING).toBe(
      'color-mix(in srgb, var(--dsw-alias-state-warn-primary) 12%, transparent)',
    )
    expect(TOKEN_FILL_SUCCESS).toBe(
      'color-mix(in srgb, var(--dsw-alias-state-success-primary) 10%, transparent)',
    )
    expect(TOKEN_FILL_ACCENT).toBe(
      'color-mix(in srgb, var(--dsw-alias-state-business-primary) 10%, transparent)',
    )
    // One spelling for the legacy background-tertiary alias: kept as the
    // pre-family fallback under the theme's opaque layer-3 surface, and
    // composed once more into the layer-1 and module-platform composites.
    expect(TOKEN_BG_TERTIARY).toBe(
      'var(--dsw-alias-bg-layer-3, var(--dsw-alias-background-tertiary, rgba(128,128,128,0.12)))',
    )
    expect(TOKEN_FILL_LAYER_1).toBe(
      'var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-layer-3, var(--dsw-alias-background-tertiary, rgba(128,128,128,0.12))))',
    )
    expect(TOKEN_BG_MODULE).toBe(
      'var(--dsw-alias-bg-module-platform, var(--dsw-alias-bg-layer-3, var(--dsw-alias-background-tertiary, rgba(128,128,128,0.12))))',
    )
    // The compact radius stays the card's deliberate 6 px between-step:
    // the host --dsw-radius-* scale (4/8/12/16/20 px) has no 6 px member.
    expect(COMPACT_RADIUS).toBe(6)
  })

  // The single-spelling scope invariant: 00-global/tokens.ts is the one file
  // under src/render that spells a --dsw-*/--dsh-* name in a var() read;
  // every other tier file reads a TOKEN_* constant. A component that starts
  // spelling a token inline is the drift this spec fails.
  const renderDir = fileURLToPath(new URL('../src/render', import.meta.url))
  function collectInlineSpellings(dir: string, includeCanonical = false): string[] {
    const offenders: string[] = []
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name)
      if (entry.isDirectory()) {
        offenders.push(...collectInlineSpellings(full, includeCanonical))
      } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
        const rel = relative(renderDir, full)
        if (rel === join('00-global', 'tokens.ts') && !includeCanonical) {
          continue
        }
        if (readFileSync(full, 'utf8').includes('var(--d')) {
          offenders.push(rel)
        }
      }
    }
    return offenders
  }

  it('spells a token var() read in no render file outside 00-global/tokens.ts', () => {
    // The positive witness first: the walk must reach the tier files and the
    // probe must fire on the canonical file, or the empty absence result
    // below would be vacuous.
    expect(collectInlineSpellings(renderDir, true)).toEqual([join('00-global', 'tokens.ts')])
    expect(collectInlineSpellings(renderDir)).toEqual([])
  })
})
