/**
 * The VRAM Est. meter component: the to-scale segmented bar (weights / KV /
 * overhead / workspace / free / OS reserve) against the full card, the segment
 * legend, the largest-fitting-context and reserve readouts, and the "Unknown
 * Engine(s)" banner that names the VRAM the detector's foreign engine programs
 * are holding.
 *
 * A pure draw of the summary's meterModel: the card renders it after every
 * re-price, and a null model (no summary yet) renders nothing.
 * @module dsh-plugin-local-infer/client/render/02-components/Meter
 */

import type { CSSProperties, ReactNode } from 'react'
import type { MeterModel, MeterSegment } from 'dsh-plugin-local-infer/ui'
import {
  COMPACT_RADIUS,
  TOKEN_FILL_WARNING,
  TOKEN_LABEL_SECONDARY,
  TOKEN_LABEL_WARNING,
  TOKEN_STROKE,
} from '../00-global/tokens.ts'
import type { TextTable } from '../../text.ts'
import { react } from '../react.ts'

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

// The color a model's segment reads when this palette never priced its key:
// the bar segment and the legend swatch share it.
const UNPRICED_SEGMENT_COLOR = '#ccc'

// formatGib spells one byte count as its GiB size with two decimals (the
// one GiB read the segment tooltips, the reserve readout, and the
// unknown-engines body all price from).
function formatGib(bytes: number): string {
  return (bytes / 1024 / 1024 / 1024).toFixed(2)
}

// The bar: one strip the segments fill to scale, in bar order, outlined with
// the card hairline and clipped to the bar's radius by overflow.
const METER_BAR_STYLE: CSSProperties = {
  display: 'flex',
  height: 14,
  borderRadius: COMPACT_RADIUS,
  overflow: 'hidden',
  border: '1px solid ' + TOKEN_STROKE,
}

// The reserve segment's hatch: the card's own budget floor reads as texture
// instead of a flat dark block, so it never passes for the free segment next
// to it. The hatch lines are a lighter dark gray so the texture survives dark
// mode.
const RESERVE_HATCH =
  'repeating-linear-gradient(45deg, ' +
  SEGMENT_COLORS.reserve +
  ', ' +
  SEGMENT_COLORS.reserve +
  ' 4px, #4d4d4d 4px, #4d4d4d 8px)'

// One bar segment: its share of the card width, painted with the palette (the
// reserve hatched, every other segment a flat fill).
function segmentStyle(segment: MeterSegment): CSSProperties {
  return {
    width: segment.percent + '%',
    background:
      segment.key === 'reserve'
        ? RESERVE_HATCH
        : SEGMENT_COLORS[segment.key] || UNPRICED_SEGMENT_COLOR,
  }
}

// The legend: the segment names under the bar, wrapping inside the card.
const LEGEND_STYLE: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '4px 12px',
  marginTop: 8,
  fontSize: 11,
}

// One legend row: the swatch chip then its segment name.
const LEGEND_ITEM_STYLE: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
}

// One legend swatch: the segment's color chip, the key to the bar above it.
// Its background is the per-segment palette read, added at the call site.
const LEGEND_SWATCH_STYLE: CSSProperties = {
  width: 8,
  height: 8,
  borderRadius: 2,
  display: 'inline-block',
}

// The readout under the legend: the largest fitting context, the estimate's
// source, and where the reserve value came from.
const READOUT_STYLE: CSSProperties = {
  marginTop: 8,
  fontSize: 12,
  color: TOKEN_LABEL_SECONDARY,
}

// The "Unknown Engine(s)" banner: the warning pair the card paints over a
// foreign-engine footprint. TASK-022 settled its hand-spelled fill and
// label (rgba(255,199,0,0.12) and #b45309, a different legacy warning hue
// and a darker text tone) onto the shared TOKEN_FILL_WARNING and
// TOKEN_LABEL_WARNING reads the verdict and guideline banners use. The
// border-warning read is the vocabulary's only one: no tokens.ts member is
// warranted for a single site, and its fallback hue now follows the
// settled family.
const UNKNOWN_ENGINES_STYLE: CSSProperties = {
  marginTop: 8,
  padding: '6px 8px',
  borderRadius: COMPACT_RADIUS,
  fontSize: 12,
  background: TOKEN_FILL_WARNING,
  border: '1px solid var(--dsw-alias-border-warning, rgba(255,159,10,0.4))',
  color: TOKEN_LABEL_WARNING,
}

export interface MeterProps {
  meter: MeterModel | null
  t: TextTable
}

/**
 * Meter renders the VRAM Est. section. The bar segments read against the full
 * card the way the NInfer calculator draws it, with the OS reserve hatched at
 * the far end. The reserve readout names where the dark segment's value came
 * from (the 3 GiB default, a config value, a foreign engine, or the GPU-usage
 * fallback), so the readout and the bar agree.
 */
export function Meter(props: MeterProps): ReactNode {
  const { meter, t } = props
  if (meter === null) {
    return null
  }
  const bar = (
    <div style={METER_BAR_STYLE}>
      {meter.segments.map((segment) => (
        <div
          key={segment.key}
          title={segment.label + ': ' + formatGib(segment.bytes) + ' GiB'}
          style={segmentStyle(segment)}
        />
      ))}
    </div>
  )
  const legend = (
    <div style={LEGEND_STYLE}>
      {meter.segments.map((segment) => (
        <span key={segment.key} style={LEGEND_ITEM_STYLE}>
          <span
            style={{
              ...LEGEND_SWATCH_STYLE,
              background: SEGMENT_COLORS[segment.key] || UNPRICED_SEGMENT_COLOR,
            }}
          />
          {segment.label}
        </span>
      ))}
    </div>
  )
  const sourceLabel =
    meter.source === 'measured'
      ? t.meterSourceMeasured
      : meter.source === 'estimated'
        ? t.meterSourceEstimated
        : t.meterSourceNotMeasured
  // The reserve readout names where the dark segment's value came from:
  // the 3 GiB default, a config value, a foreign engine the probe
  // detected by process, or the 75%-GPU-usage fallback. The value is the
  // reserve segment's byte count, so the readout and the bar agree.
  const reserveSegment = meter.segments.find((segment) => segment.key === 'reserve') ?? null
  const reserveSourceLabel =
    meter.reserveSource === 'foreign-process'
      ? t.reserveForeign
      : meter.reserveSource === 'gpu-usage'
        ? t.reserveGpuBusy
        : meter.reserveSource === 'explicit'
          ? t.reserveExplicit
          : t.reserveDefault
  const readout = (
    <div style={READOUT_STYLE}>
      <span>{t.largestContext + ': '}</span>
      {meter.largestFittingContext !== null ? (
        <strong>{String(meter.largestFittingContext) + ' ' + t.tokens}</strong>
      ) : (
        <span>—</span>
      )}
      <span>{'  ·  ' + sourceLabel}</span>
      <div style={{ marginTop: 2 }}>
        <span>{t.reserveReadout + ': '}</span>
        <span>
          {formatGib(reserveSegment ? reserveSegment.bytes : 0) +
            ' GiB ' +
            reserveSourceLabel}
        </span>
      </div>
    </div>
  )
  // The "Unknown Engine(s)" section: a yellow readout that names the VRAM
  // the detector's foreign engine programs are holding, so the user sees
  // the footprint a provider launched in another session is eating off
  // the card. Absent when no provider reads as unsure.
  const unknownEngines =
    meter.unknownEngines !== null ? (
      <div style={UNKNOWN_ENGINES_STYLE}>
        <div style={{ fontWeight: 600, marginBottom: 2 }}>{t.unknownEnginesTitle}</div>
        <span>
          {formatGib(meter.unknownEngines.bytes) +
            ' GiB ' +
            t.unknownEnginesBody}
        </span>
      </div>
    ) : null
  return (
    <div style={{ marginTop: 8 }}>
      <div style={{ fontWeight: 600, fontSize: 12, marginBottom: 6 }}>{t.meterTitle}</div>
      {bar}
      {legend}
      {readout}
      {unknownEngines}
    </div>
  )
}
