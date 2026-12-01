/**
 * The card's single-owner style constants: each style here is read by one
 * renderer, and stays here until the refactor task that moves its owner. The
 * shared design-token vocabulary and the styles two or more renderers read
 * live in render/00-global/tokens.ts, which this module draws from.
 *
 * Every value reads a --dsw-* design token with a legacy fallback, so the
 * card sits in the page with the host's own controls and the bundle keeps
 * rendering on a host without the token family. The constants are plain
 * data (the react and ui imports are type-only and erased at bundle time),
 * so the artifact stays free of a third platform require.
 * @module dsh-plugin-local-infer/client/styles
 */

import type { CSSProperties } from 'react'
import type { MeterSegment, WarningTone } from 'dsh-plugin-local-infer/ui'
import {
  TOKEN_ACCENT,
  TOKEN_FILL_ERROR,
  TOKEN_FILL_LAYER_1,
  TOKEN_FILL_WARNING,
  TOKEN_FONT_MONO,
  TOKEN_LABEL_ERROR,
  TOKEN_LABEL_PRIMARY,
  TOKEN_LABEL_SECONDARY,
  TOKEN_LABEL_TERTIARY,
  TOKEN_LABEL_WARNING,
  TOKEN_RADIUS_XL,
  TOKEN_STROKE,
} from './render/00-global/tokens.ts'

/** The meter segment keys the palette prices, in bar order. */
export type SegmentKey = MeterSegment['key']

// The meter's segment palette. The bar reads against the full card the way
// the NInfer calculator draws it, with the OS reserve at the far end.
// The reserve is dark, not light: it is the card's own budget floor, not
// free space, and a light swatch read as "free" next to the free segment.
// The dark fill keeps its identity in both themes, and the hatch lines
// stay a lighter dark gray so the texture survives dark mode.
export const SEGMENT_COLORS: Record<SegmentKey, string> = {
  weights: '#4f8ff7',
  kv: '#34c38f',
  // Teal, not the orange it used to be: the orange read as a warning next
  // to the workspace purple and the free gray, so the sequence-state
  // segment now sits in the cool end of the palette.
  overhead: '#14b8a6',
  workspace: '#b07ff7',
  free: '#d9d9d9',
  reserve: '#1c1c1c',
}

// The card frame reads the DSH settings-card tokens the Plugins page
// cards use (0.5px stroke, xl radius, the settings-card fill), so the
// bundle's config card sits in the page with the inventory cards. The
// legacy tokens stay as fallbacks for a host without the settings-card
// family.
export const CARD_STYLE: CSSProperties = {
  border: '0.5px solid var(--dsw-alias-settings-card-stroke, ' + TOKEN_STROKE + ')',
  borderRadius: TOKEN_RADIUS_XL,
  background:
    'var(--dsw-alias-settings-card-fill, var(--dsw-alias-background-secondary, rgba(128,128,128,0.06)))',
  padding: 16,
  display: 'flex',
  flexDirection: 'column',
  gap: 12,
  fontSize: 13,
  color: TOKEN_LABEL_PRIMARY,
}

// The VRAM verdict banner: red when the estimate is over the card's
// budget, amber when it fits.
export function BANNER_STYLE(status: string): CSSProperties {
  return {
    padding: '8px 12px',
    borderRadius: 8,
    fontSize: 12,
    background: status === 'over' ? TOKEN_FILL_ERROR : TOKEN_FILL_WARNING,
    color: status === 'over' ? TOKEN_LABEL_ERROR : TOKEN_LABEL_WARNING,
  }
}

// The guideline warning banner. The tone follows the worst level the
// warning model carries: red for an error, amber for a warning, neutral
// for info, the same contract the warnings render model tests pin.
export function WARNING_BANNER_STYLE(tone: WarningTone): CSSProperties {
  return {
    padding: '8px 12px',
    borderRadius: 8,
    fontSize: 12,
    lineHeight: 1.5,
    background:
      tone === 'red'
        ? TOKEN_FILL_ERROR
        : tone === 'amber'
          ? TOKEN_FILL_WARNING
          : 'var(--dsw-alias-fill-quaternary, rgba(128,128,128,0.08))',
    color:
      tone === 'red'
        ? TOKEN_LABEL_ERROR
        : tone === 'amber'
          ? TOKEN_LABEL_WARNING
          : 'inherit',
  }
}

// The per-field inline warning line, painted in the same tone contract
// as the banner.
export function INLINE_WARNING_STYLE(tone: WarningTone): CSSProperties {
  return {
    fontSize: 11,
    marginTop: 2,
    color:
      tone === 'red'
        ? TOKEN_LABEL_ERROR
        : tone === 'amber'
          ? TOKEN_LABEL_WARNING
          : TOKEN_LABEL_TERTIARY,
  }
}

export const FOOTER_STYLE: CSSProperties = {
  display: 'flex',
  justifyContent: 'flex-end',
  gap: 8,
  marginTop: 4,
}

// The deps panel. The install block is a copy/paste target, so it gets a
// monospace pre with its own copy button; the dep rows read their status
// from a state dot (the DSH StateDot, or its glyph fallback), not a word,
// so a long list stays scannable.
export const DEPS_ROW_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'baseline',
  gap: 6,
  fontSize: 12,
  marginTop: 2,
}

export const INSTALL_BLOCK_STYLE: CSSProperties = {
  margin: '8px 0',
  padding: 8,
  borderRadius: 6,
  background: 'var(--dsw-alias-background-tertiary, rgba(128,128,128,0.08))',
  border: '1px solid ' + TOKEN_STROKE,
  fontSize: 11,
  lineHeight: 1.5,
  whiteSpace: 'pre-wrap',
  wordBreak: 'break-all',
  fontFamily: TOKEN_FONT_MONO,
}

// The Custom Arguments table. A three-column grid (parameter, value, the
// + / - controls) the user fills with extra launch flags. The header row
// reads the tertiary section label; the inputs reuse the card's Input atom
// tokens, and the + / - controls are the compact ghost buttons.
export const CUSTOM_ARGS_GRID_STYLE: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '1fr 1fr auto',
  gap: 6,
  alignItems: 'center',
  marginTop: 4,
}

export const CUSTOM_ARGS_HEADER_STYLE: CSSProperties = {
  fontSize: 11,
  fontWeight: 600,
  color: TOKEN_LABEL_TERTIARY,
}

export const CUSTOM_ARGS_BUTTONS_STYLE: CSSProperties = {
  display: 'flex',
  gap: 4,
  justifyContent: 'flex-end',
}

// The circular header buttons: the "?" help toggle and the refresh
// action. The active state reads as the accent fill; the inactive state
// as the muted outline. The help preference persists through the save
// route, so it survives a reload.
export function HELP_BUTTON_STYLE(active: boolean): CSSProperties {
  return {
    width: 20,
    height: 20,
    flex: 'none',
    borderRadius: '50%',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
    fontSize: 12,
    lineHeight: 1,
    cursor: 'pointer',
    border: '1px solid ' + (active ? TOKEN_ACCENT : TOKEN_STROKE),
    background: active ? TOKEN_ACCENT : 'transparent',
    color: active ? '#fff' : TOKEN_LABEL_SECONDARY,
  }
}

// The thin progress strip the 'getting' title-bar control renders: a 4px
// rounded track the download fill grows through. The track reads the layer-1
// background token the inputs read, the fill reads the accent token, so the
// strip sits in the page with the card's own controls in both themes. The
// primitives package exports no Progress component, so the strip is a custom
// native control on these tokens (render/primitives.tsx guards a future seed
// Progress member against it).
export const PROGRESS_STRIP_TRACK: CSSProperties = {
  flex: 1,
  minWidth: 80,
  height: 4,
  borderRadius: 2,
  overflow: 'hidden',
  background: TOKEN_FILL_LAYER_1,
}

// clampPercent clamps a percent value to the 0-100 range the progress strip
// spans, so an out-of-range bar update (a parser edge) never overflows the
// track. The strip's fill width and its aria-valuenow share it.
export function clampPercent(percent: number): number {
  return Math.max(0, Math.min(100, percent))
}

// progressStripFillStyle renders the strip's fill: the accent bar whose width
// is the percent complete, clamped to the 0-100 range the track spans.
export function progressStripFillStyle(percent: number): CSSProperties {
  return {
    height: '100%',
    width: clampPercent(percent) + '%',
    background: TOKEN_ACCENT,
  }
}

// The per-field description line: it sits under the input column (the
// 120px label plus the 8px row gap) in the tertiary label the disabled
// reason reads, so a two-line description stays a quiet annotation.
export const HELP_ROW_STYLE: CSSProperties = {
  fontSize: 11,
  lineHeight: 1.4,
  marginTop: 2,
  marginLeft: 128,
  color: TOKEN_LABEL_TERTIARY,
}
