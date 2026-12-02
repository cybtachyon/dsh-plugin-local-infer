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
import type { CSSProperties } from 'react';
/** The single accent color: primary fills, active controls, progress. */
export declare const TOKEN_ACCENT = "var(--dsw-alias-accent, #0a84ff)";
/** The lead label text color. */
export declare const TOKEN_LABEL_PRIMARY = "var(--dsw-alias-label-primary, rgba(0,0,0,0.85))";
/**
 * The lead label color over a field fill, where the fallback is the inherited
 * color (a host without the token must not paint a fixed dark on a dark field).
 */
export declare const TOKEN_LABEL_PRIMARY_INHERIT = "var(--dsw-alias-label-primary, inherit)";
/** The secondary label text color: field labels and quiet controls. */
export declare const TOKEN_LABEL_SECONDARY = "var(--dsw-alias-label-secondary, rgba(0,0,0,0.55))";
/** The tertiary label text color: section headers and annotation lines. */
export declare const TOKEN_LABEL_TERTIARY = "var(--dsw-alias-label-tertiary, rgba(127,127,127,0.8))";
/** The error text color: over-budget verdicts and failed states. */
export declare const TOKEN_LABEL_ERROR = "var(--dsw-alias-label-error, #ff3b30)";
/** The warning text color: fitting-but-tight verdicts and pending states. */
export declare const TOKEN_LABEL_WARNING = "var(--dsw-alias-label-warning, #ff9f0a)";
/** The success text color: satisfied requirement rows. */
export declare const TOKEN_LABEL_SUCCESS = "var(--dsw-alias-label-success, #34c38f)";
/** The error fill: the background behind an error label. */
export declare const TOKEN_FILL_ERROR = "var(--dsw-alias-fill-error, rgba(255,59,48,0.12))";
/** The warning fill: the background behind a warning label. */
export declare const TOKEN_FILL_WARNING = "var(--dsw-alias-fill-warning, rgba(255,159,10,0.12))";
/** The success fill: the background behind a success label. */
export declare const TOKEN_FILL_SUCCESS = "var(--dsw-alias-fill-success, rgba(52,195,143,0.12))";
/** The accent fill: the background behind the accent-painted info chip. */
export declare const TOKEN_FILL_ACCENT = "var(--dsw-alias-fill-accent, rgba(10,132,255,0.12))";
/** The hairline stroke a card, field, or button outlines itself with. */
export declare const TOKEN_STROKE = "var(--dsw-alias-border-secondary, rgba(128,128,128,0.24))";
/** The field stroke: the layer-4 hairline, falling back to the card stroke. */
export declare const TOKEN_STROKE_L4: string;
export declare const TOKEN_BG_TERTIARY = "var(--dsw-alias-background-tertiary, rgba(128,128,128,0.12))";
/** The field fill: the layer-1 surface the inputs and tracks read. */
export declare const TOKEN_FILL_LAYER_1: string;
/** The monospace family: code blocks, install strings, and command values. */
export declare const TOKEN_FONT_MONO = "var(--dsw-alias-font-mono, ui-monospace, monospace)";
/** The control radius: inputs, selects, and compact rows. */
export declare const TOKEN_RADIUS_MD = "var(--dsw-radius-md, 8px)";
/** The card radius: the frame a card and its panels round to. */
export declare const TOKEN_RADIUS_XL = "var(--dsw-radius-xl, 12px)";
/**
 * The dim level the card's dirty gate puts on a disabled control. Read by
 * two or more renderers (the Checkbox, NumberField, and TextInput atoms),
 * so it sits in the shared vocabulary.
 */
export declare const DISABLED_OPACITY = 0.5;
export declare const ROW_STYLE: CSSProperties;
export declare const LABEL_STYLE: CSSProperties;
export declare const INPUT_STYLE: CSSProperties;
export declare const SECTION_STYLE: CSSProperties;
export declare const COMMAND_ROW_STYLE: CSSProperties;
export declare const COMMAND_TEXT_STYLE: CSSProperties;
export declare const COMPACT_RADIUS = 6;
export declare const BUTTON_BASE: CSSProperties;
export declare const GHOST_BUTTON: CSSProperties;
export declare const DANGER_GHOST_BUTTON: CSSProperties;
export declare const PRIMARY_BUTTON: CSSProperties;
export declare const SUDO_STATE_LABEL_COLOR: string;
//# sourceMappingURL=tokens.d.ts.map
