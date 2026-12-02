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
  TOKEN_BG_TERTIARY,
  TOKEN_FILL_ACCENT,
  TOKEN_FILL_LAYER_1,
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
    expect(over.background).toBe('var(--dsw-alias-fill-error, rgba(255,59,48,0.12))')
    expect(over.color).toBe('var(--dsw-alias-label-error, #ff3b30)')
    for (const status of ['fits', 'tight', 'not-measured']) {
      const style = BANNER_STYLE(status)
      expect(style.background).toBe('var(--dsw-alias-fill-warning, rgba(255,159,10,0.12))')
      expect(style.color).toBe('var(--dsw-alias-label-warning, #ff9f0a)')
    }
  })

  it('paints the warning banner per tone', () => {
    expect(WARNING_BANNER_STYLE('red').background).toBe(
      'var(--dsw-alias-fill-error, rgba(255,59,48,0.12))',
    )
    expect(WARNING_BANNER_STYLE('amber').background).toBe(
      'var(--dsw-alias-fill-warning, rgba(255,159,10,0.12))',
    )
    const neutral = WARNING_BANNER_STYLE('neutral')
    expect(neutral.background).toBe('var(--dsw-alias-fill-quaternary, rgba(128,128,128,0.08))')
    expect(neutral.color).toBe('inherit')
  })

  it('paints the inline warning per tone', () => {
    expect(INLINE_WARNING_STYLE('red').color).toBe('var(--dsw-alias-label-error, #ff3b30)')
    expect(INLINE_WARNING_STYLE('amber').color).toBe(
      'var(--dsw-alias-label-warning, #ff9f0a)',
    )
    expect(INLINE_WARNING_STYLE('neutral').color).toBe(
      'var(--dsw-alias-label-tertiary, rgba(127,127,127,0.8))',
    )
  })

  it('paints the sudo wait control label with the state-warn token pair', () => {
    expect(SUDO_STATE_LABEL_COLOR).toBe(
      'var(--dsw-alias-state-warn-primary, var(--dsw-alias-label-warning, #ff9f0a))',
    )
  })

  it('paints the help button as an accent fill when active', () => {
    const active = HELP_BUTTON_STYLE(true)
    expect(active.background).toBe('var(--dsw-alias-accent, #0a84ff)')
    expect(active.color).toBe('#fff')
    const inactive = HELP_BUTTON_STYLE(false)
    expect(inactive.background).toBe('transparent')
    expect(inactive.color).toBe('var(--dsw-alias-label-secondary, rgba(0,0,0,0.55))')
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

  it('paints the danger ghost with the error label, the spread fix (TASK-022)', () => {
    // The error color must win over GHOST_BUTTON's color: 'inherit' (the
    // old order let the ghost paint and the Logs control's error read
    // never rendered).
    expect(DANGER_GHOST_BUTTON.color).toBe('var(--dsw-alias-label-error, #ff3b30)')
    expect(GHOST_BUTTON.color).toBe('inherit')
    expect(DANGER_GHOST_BUTTON.border).toBe(BUTTON_BASE.border)
    expect(DANGER_GHOST_BUTTON.background).toBe('transparent')
  })

  it('composes the background-tertiary family at one fallback (TASK-022)', () => {
    // One spelling for --dsw-alias-background-tertiary (the family settled
    // on the 0.12 fill alpha), composed into the layer-1 composite.
    expect(TOKEN_BG_TERTIARY).toBe('var(--dsw-alias-background-tertiary, rgba(128,128,128,0.12))')
    expect(TOKEN_FILL_LAYER_1).toBe(
      'var(--dsw-alias-bg-layer-1, var(--dsw-alias-background-tertiary, rgba(128,128,128,0.12)))',
    )
    // The fourth label/fill pair: the info chip's accent fill.
    expect(TOKEN_FILL_ACCENT).toBe('var(--dsw-alias-fill-accent, rgba(10,132,255,0.12))')
    // The compact radius stays the card's deliberate 6 px between-step:
    // the host --dsw-radius-* scale (4/8/12/16/20 px) has no 6 px member.
    expect(COMPACT_RADIUS).toBe(6)
  })

  it('clamps the progress percent to the 0-100 range the strip spans', () => {
    expect(clampPercent(42)).toBe(42)
    expect(clampPercent(150)).toBe(100)
    expect(clampPercent(-5)).toBe(0)
  })
})
