/**
 * The design-token vocabulary and the broadly-applied styles the card tree
 * draws from: every --dsw-* and --dsh-* token name the renderers use is
 * spelled here once, and the style objects two or more renderers read are
 * built from those names.
 *
 * Each token leads with the family the installed theme defines, so the host's
 * light/dark pair renders, and nests the older alias or a literal a
 * pre-family host still resolves; the state fills carry no legacy fallback,
 * they mix a percentage of a defined state primary instead (the host Tag
 * recipe), a mode-derived value. The card keeps sitting in with the host's
 * own controls on either kind of host. The constants are plain data (the
 * react import is type-only and erased at bundle time), so the artifact
 * stays free of a third platform require.
 * @module dsh-plugin-local-infer/client/render/00-global/tokens
 */
import type { CSSProperties } from 'react';
/**
 * The single accent color: primary fills, active controls, progress.
 * business-primary is the family the theme pairs for light and dark (the
 * legacy accent alias is undefined there, so it alone rendered the literal).
 */
export declare const TOKEN_ACCENT = "var(--dsw-alias-state-business-primary, var(--dsw-alias-accent, #0a84ff))";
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
/**
 * The caption label text color: the tone the host's own composer triggers
 * paint their chevrons with (the permission control reads caption directly),
 * so a plugin entry seated in the same row keeps its caret at the same step.
 * The theme pairs neutral-bluish-400 for light with 600 for dark; the
 * tertiary chain keeps a pre-caption host on a nearby value.
 */
export declare const TOKEN_LABEL_CAPTION = "var(--dsw-alias-label-caption, var(--dsw-alias-label-tertiary, rgba(127,127,127,0.8)))";
/**
 * The dimmed label text color: the state a disabled host control drops its
 * label to (the permission trigger's :disabled rule reads it). The theme
 * pairs neutral-bluish-200 for light with 750 for dark, a step below
 * tertiary; the literal keeps a pre-family host on a readable tint.
 */
export declare const TOKEN_LABEL_DIMMED = "var(--dsw-alias-label-dimmed, rgba(127,127,127,0.45))";
/**
 * The error text color: over-budget verdicts and failed states. The
 * state-error family carries the theme's light/dark pair; the legacy
 * label-error alias (undefined on the theme) stays as the pre-family value.
 */
export declare const TOKEN_LABEL_ERROR = "var(--dsw-alias-state-error-primary, var(--dsw-alias-label-error, #ff3b30))";
/**
 * The warning text color: fitting-but-tight verdicts and pending states.
 * The state-warn family is the theme's defined warn step; the legacy
 * label-warning alias stays as the pre-family value.
 */
export declare const TOKEN_LABEL_WARNING = "var(--dsw-alias-state-warn-primary, var(--dsw-alias-label-warning, #ff9f0a))";
/**
 * The success text color: satisfied requirement rows. The state-success
 * family is the theme's defined success step; the legacy label-success
 * alias stays as the pre-family value.
 */
export declare const TOKEN_LABEL_SUCCESS = "var(--dsw-alias-state-success-primary, var(--dsw-alias-label-success, #34c38f))";
/** The error fill: the background behind an error label. */
export declare const TOKEN_FILL_ERROR = "color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent)";
/** The warning fill: the background behind a warning label. */
export declare const TOKEN_FILL_WARNING = "color-mix(in srgb, var(--dsw-alias-state-warn-primary) 12%, transparent)";
/** The success fill: the background behind a success label. */
export declare const TOKEN_FILL_SUCCESS = "color-mix(in srgb, var(--dsw-alias-state-success-primary) 10%, transparent)";
/** The accent fill: the background behind the accent-painted info chip. */
export declare const TOKEN_FILL_ACCENT = "color-mix(in srgb, var(--dsw-alias-state-business-primary) 10%, transparent)";
/**
 * The hairline stroke a card, field, or button outlines itself with. l3 is
 * the step the primitives' Button ghost border reads, so the card's outlines
 * sit in the host's border scale.
 */
export declare const TOKEN_STROKE = "var(--dsw-alias-border-l3, var(--dsw-alias-border-secondary, rgba(128,128,128,0.24)))";
/** The field stroke: the layer-4 hairline, falling back to the card stroke. */
export declare const TOKEN_STROKE_L4: string;
/**
 * The warning-tinted hairline: the Unknown Engines banner's border. 40% of
 * the mode's warn-primary keeps the alpha the site's border-warning literal
 * carried.
 */
export declare const TOKEN_STROKE_WARN = "color-mix(in srgb, var(--dsw-alias-state-warn-primary) 40%, transparent)";
/**
 * The quiet hairline: the UnsureBanner box's border. l2 light is within a
 * hair of the 8% black the site's stroke-secondary literal carried.
 */
export declare const TOKEN_STROKE_QUIET = "var(--dsw-alias-border-l2, var(--dsw-alias-stroke-secondary, rgba(0,0,0,0.08)))";
export declare const TOKEN_BG_TERTIARY = "var(--dsw-alias-bg-layer-3, var(--dsw-alias-background-tertiary, rgba(128,128,128,0.12)))";
export declare const TOKEN_BG_MODULE: string;
export declare const TOKEN_BG_HOVER = "var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.16))";
/** The card frame stroke: the settings-card hairline the Plugins page cards read. */
export declare const TOKEN_STROKE_CARD: string;
/**
 * The card frame fill: the settings-card surface the Plugins page cards
 * read. settings-card-fill is defined as bg-layer-2, so that is the nested
 * fallback (the dead background-secondary alias never resolved).
 */
export declare const TOKEN_FILL_CARD = "var(--dsw-alias-settings-card-fill, var(--dsw-alias-bg-layer-2, rgba(128,128,128,0.06)))";
/** The field fill: the layer-1 surface the inputs and tracks read. */
export declare const TOKEN_FILL_LAYER_1: string;
/**
 * The monospace family: code blocks, install strings, and command values.
 * --dsh-font-family-code is the user-override slot the theme nests
 * code-default under (its own text-family idiom); the old alias-font-mono
 * name is undefined on the theme.
 */
export declare const TOKEN_FONT_MONO = "var(--dsh-font-family-code, var(--dsh-font-family-code-default, ui-monospace, monospace))";
/**
 * The control radius: inputs, selects, and compact rows. The host's md is
 * 12 px and the primitives' Input atom rounds with --dsw-radius-md too, so
 * the host's scale wins and the card's inputs match the host's field. The
 * 8 px literal only bites on a host without the radius scale.
 */
export declare const TOKEN_RADIUS_MD = "var(--dsw-radius-md, 8px)";
/**
 * The compact control radius: the composer-row triggers round to sm, the step
 * the host's own permission trigger reads (--dsw-radius-sm is 8 px on the
 * theme). The 6 px literal is the card's between-step (COMPACT_RADIUS) and
 * bites only on a host without the radius scale.
 */
export declare const TOKEN_RADIUS_SM = "var(--dsw-radius-sm, 6px)";
/**
 * The card radius: the frame a card and its panels round to. The host
 * defines xl at 20 px and the card already renders it; the 12 px literal is
 * inert except on a host without the radius scale.
 */
export declare const TOKEN_RADIUS_XL = "var(--dsw-radius-xl, 12px)";
export declare const TOKEN_FOCUS_RING_WIDTH = "var(--dsw-focus-ring-width, 2px)";
export declare const TOKEN_FOCUS_RING_COLOR = "var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary, #0a84ff))";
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
export declare const SUDO_STATE_LABEL_COLOR = "var(--dsw-alias-state-warn-primary, var(--dsw-alias-label-warning, #ff9f0a))";
//# sourceMappingURL=tokens.d.ts.map
