/**
 * The design-token vocabulary and the broadly-applied styles the card tree
 * draws from: every --dsw-* token string the renderers repeat is named here
 * once, and the style objects two or more renderers read are built from those
 * names.
 *
 * Every token carries a legacy fallback, so the card sits in the page with the
 * host's own controls and the bundle keeps rendering on a host without the
 * newer token family. The constants are plain data (the react import is
 * type-only and erased at bundle time), so the artifact stays free of a third
 * platform require.
 * @module dsh-plugin-local-infer/client/render/00-global/tokens
 */

import type { CSSProperties } from 'react'

// The token vocabulary. A token string is written once here and composed by
// the styles below; a nested fallback keeps the older token family as the
// value a pre-family host still resolves.

/** The single accent color: primary fills, active controls, progress. */
export const TOKEN_ACCENT = 'var(--dsw-alias-accent, #0a84ff)'

/** The lead label text color. */
export const TOKEN_LABEL_PRIMARY = 'var(--dsw-alias-label-primary, rgba(0,0,0,0.85))'

/**
 * The lead label color over a field fill, where the fallback is the inherited
 * color (a host without the token must not paint a fixed dark on a dark field).
 */
export const TOKEN_LABEL_PRIMARY_INHERIT = 'var(--dsw-alias-label-primary, inherit)'

/** The secondary label text color: field labels and quiet controls. */
export const TOKEN_LABEL_SECONDARY = 'var(--dsw-alias-label-secondary, rgba(0,0,0,0.55))'

/** The tertiary label text color: section headers and annotation lines. */
export const TOKEN_LABEL_TERTIARY = 'var(--dsw-alias-label-tertiary, rgba(127,127,127,0.8))'

/** The error text color: over-budget verdicts and failed states. */
export const TOKEN_LABEL_ERROR = 'var(--dsw-alias-label-error, #ff3b30)'

/** The warning text color: fitting-but-tight verdicts and pending states. */
export const TOKEN_LABEL_WARNING = 'var(--dsw-alias-label-warning, #ff9f0a)'

/** The success text color: satisfied requirement rows. */
export const TOKEN_LABEL_SUCCESS = 'var(--dsw-alias-label-success, #34c38f)'

/** The error fill: the background behind an error label. */
export const TOKEN_FILL_ERROR = 'var(--dsw-alias-fill-error, rgba(255,59,48,0.12))'

/** The warning fill: the background behind a warning label. */
export const TOKEN_FILL_WARNING = 'var(--dsw-alias-fill-warning, rgba(255,159,10,0.12))'

/** The success fill: the background behind a success label. */
export const TOKEN_FILL_SUCCESS = 'var(--dsw-alias-fill-success, rgba(52,195,143,0.12))'

/** The hairline stroke a card, field, or button outlines itself with. */
export const TOKEN_STROKE = 'var(--dsw-alias-border-secondary, rgba(128,128,128,0.24))'

// The sub-box hairline: the full border string the provider entry rows and
// the logs pane outline themselves with (were the ProviderList and LogsPanel
// literals). It is a near miss for TOKEN_STROKE's rgba(128,128,128,0.24);
// the fold into the token read is a value decision TASK-022 owns, so the
// literal stays spelled here, in one place, until then.
export const BOX_HAIRLINE = '1px solid rgba(127,127,127,0.25)'

/** The field stroke: the layer-4 hairline, falling back to the card stroke. */
export const TOKEN_STROKE_L4 = 'var(--dsw-alias-border-l4, ' + TOKEN_STROKE + ')'

/** The field fill: the layer-1 surface the inputs and tracks read. */
// The nested 0.12 fallback diverges from the 0.08 of the direct
// --dsw-alias-background-tertiary reads
// (02-components/DepsPanel.tsx INSTALL_BLOCK_STYLE, formerly styles.ts,
// 01-atoms/Tag.tsx TAG_TONE_STYLES.quiet). TASK-022 owns that
// reconciliation; this spelling stays declared here until then.
export const TOKEN_FILL_LAYER_1 =
  'var(--dsw-alias-bg-layer-1, var(--dsw-alias-background-tertiary, rgba(128,128,128,0.12)))'

/** The monospace family: code blocks, install strings, and command values. */
export const TOKEN_FONT_MONO = 'var(--dsw-alias-font-mono, ui-monospace, monospace)'

/** The control radius: inputs, selects, and compact rows. */
export const TOKEN_RADIUS_MD = 'var(--dsw-radius-md, 8px)'

/** The card radius: the frame a card and its panels round to. */
export const TOKEN_RADIUS_XL = 'var(--dsw-radius-xl, 12px)'

/**
 * The dim level the card's dirty gate puts on a disabled control. Read by
 * two or more renderers (the Checkbox, NumberField, and TextInput atoms),
 * so it sits in the shared vocabulary.
 */
export const DISABLED_OPACITY = 0.5

// The broadly-applied styles. Each is read by two or more renderers; a style
// one renderer alone reads is declared inside that renderer instead.

export const ROW_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
}

export const LABEL_STYLE: CSSProperties = {
  width: 120,
  flex: 'none',
  color: TOKEN_LABEL_SECONDARY,
}

// The input reads the DSH Input atom's field tokens (the 32px layer-1
// field with the l4 hairline), so the text rows sit in the page with the
// host's own inputs. The legacy tokens stay as fallbacks for a host
// without the layer-1 family.
//
// colorScheme is what makes the *native popups* readable: the closed
// select we style, but the open option list is browser chrome. Without
// a color-scheme declaration the browser renders that list with its
// light scheme (dark text on white) even on a dark device, which is the
// unreadable dropdown the dark-mode Plugins page showed. 'light dark'
// hands the popup to the device setting: dark list, light text, in dark
// mode; light in light mode.
export const INPUT_STYLE: CSSProperties = {
  flex: 1,
  minWidth: 0,
  height: 32,
  padding: '0 8px',
  borderRadius: TOKEN_RADIUS_MD,
  border: '0.5px solid ' + TOKEN_STROKE_L4,
  background: TOKEN_FILL_LAYER_1,
  color: TOKEN_LABEL_PRIMARY_INHERIT,
  font: 'inherit',
  fontSize: 14,
  colorScheme: 'light dark',
}

export const SECTION_STYLE: CSSProperties = {
  marginTop: 8,
  fontWeight: 600,
  fontSize: 12,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
  color: TOKEN_LABEL_TERTIARY,
}

// The command row pair: the breakable mono command line beside its control,
// 4 px under the field it annotates (the model-status and chat-template
// status rows both draw it; the pair was the two components' identical
// local constants). The mono read goes through TOKEN_FONT_MONO (the fold
// the TASK-008 review set for identical-string spellings: zero DOM change).
export const COMMAND_ROW_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  marginTop: 4,
}

export const COMMAND_TEXT_STYLE: CSSProperties = {
  flex: 1,
  minWidth: 0,
  fontSize: 12,
  wordBreak: 'break-all',
  fontFamily: TOKEN_FONT_MONO,
}

// The compact radius: the 6 px round the buttons, the provider entry rows,
// the logs pane, the meter bar, the unknown-engines box, and the install
// block round to (were BUTTON_BASE's literal and the component-tier bare 6
// reads). Promotion to a --dsw-* radius token is a value decision TASK-022
// owns, so the literal stays spelled here, in one place, until then.
export const COMPACT_RADIUS = 6

export const BUTTON_BASE: CSSProperties = {
  padding: '5px 14px',
  borderRadius: COMPACT_RADIUS,
  font: 'inherit',
  cursor: 'pointer',
  border: '1px solid ' + TOKEN_STROKE,
}

export const GHOST_BUTTON: CSSProperties = {
  ...BUTTON_BASE,
  background: 'transparent',
  color: 'inherit',
}

// The danger ghost pair: the ghost button the failed-launch Logs controls
// paint (the title-bar control and the provider entry row, the pair
// TASK-010 hand-duplicated). The spread order is a known defect:
// GHOST_BUTTON's color: 'inherit' lands after the error color, so the
// intended error paint never wins and the control renders the ghost's
// inherited color. Fixing it is a visible change, so the paint decision
// stays with TASK-022; both sites render today's color through this one
// constant.
export const DANGER_GHOST_BUTTON: CSSProperties = {
  color: TOKEN_LABEL_ERROR,
  ...GHOST_BUTTON,
}

export const PRIMARY_BUTTON: CSSProperties = {
  ...BUTTON_BASE,
  background: TOKEN_ACCENT,
  color: '#fff',
  border: 'none',
}

// The "Sudo needed" control label: the state-warn token pair both
// renderers paint on the Launch control's text while the host waits for a
// password on the launching terminal (the title-bar control and the
// provider entry's Launch button). The legacy warning token and literal
// stay as fallbacks for a host without the state-warn family.
export const SUDO_STATE_LABEL_COLOR =
  'var(--dsw-alias-state-warn-primary, ' + TOKEN_LABEL_WARNING + ')'
