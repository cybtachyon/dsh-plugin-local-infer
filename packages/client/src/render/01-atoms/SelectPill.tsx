/**
 * The DSH-style dropdown: the selector pill anchor plus the host's Menu
 * (the same component the Settings (General) language row opens), portaled
 * to document.body so the card's overflow never crops the list.
 *
 * The Menu list itself carries the host's own CSS, so the pill is the only
 * chrome the card adds (injectStyles). The component keeps one hook state
 * (the open flag) per field, so it is defined at module level, not inside a
 * render function.
 * @module dsh-plugin-local-infer/client/render/01-atoms/SelectPill
 */

import type { ComponentType } from 'react'
import {
  DISABLED_OPACITY,
  TOKEN_BG_HOVER,
  TOKEN_BG_MODULE,
  TOKEN_FOCUS_RING_COLOR,
  TOKEN_FOCUS_RING_WIDTH,
  TOKEN_LABEL_PRIMARY,
  TOKEN_LABEL_TERTIARY,
  TOKEN_RADIUS_MD,
} from '../00-global/tokens.ts'
import { react } from '../react.ts'

// A host-provided component (the Menu, the chevron icon) the card renders.
type ComponentLike = ComponentType<Record<string, unknown>>

export interface SelectItem {
  id: string
  label: string
}

export interface SelectPillProps {
  Menu: ComponentLike
  Chevron?: ComponentLike | undefined
  label: string
  items: SelectItem[]
  selectedId: string
  onSelect: (id: string) => void
  disabled?: boolean | undefined
  // The pill button's element id: the row's label associates through it with
  // htmlFor, the way the native select fallback does.
  id?: string | undefined
}

const STYLE_ELEMENT_ID = 'dsh-local-infer-styles'

/**
 * injectStyles writes the selector pill's CSS once per document. A host
 * without a document (a test) skips the injection, and a second call finds
 * the existing element and returns.
 */
export function injectStyles(): void {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ELEMENT_ID)) {
    return
  }
  const style = document.createElement('style')
  style.id = STYLE_ELEMENT_ID
  // The injected CSS is composed from the shared token constants so each
  // token name is spelled once repo-wide (the whitespace they carry is inert
  // in CSS): TOKEN_BG_MODULE for the pill fill, TOKEN_BG_HOVER for the hover
  // state, and the TOKEN_FOCUS_RING_* pair for the focus outline.
  style.textContent = [
    '.dsh-li-selector{display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 14px;border:none;border-radius:' +
      TOKEN_RADIUS_MD +
      ';background:' +
      TOKEN_BG_MODULE +
      ';font:inherit;font-size:14px;line-height:22px;color:' +
      TOKEN_LABEL_PRIMARY +
      ';cursor:pointer}',
    '.dsh-li-selector:hover:not(:disabled){background:' + TOKEN_BG_HOVER + '}',
    '.dsh-li-selector:focus-visible{outline:' +
      TOKEN_FOCUS_RING_WIDTH +
      ' solid ' +
      TOKEN_FOCUS_RING_COLOR +
      ';outline-offset:2px}',
    '.dsh-li-selector:disabled{opacity:' + DISABLED_OPACITY + ';cursor:default}',
    '.dsh-li-selector-chevron{flex:none;color:' + TOKEN_LABEL_TERTIARY + '}',
  ].join('\n')
  document.head.appendChild(style)
}

/**
 * SelectPill renders the pill anchor and hands it to the host's Menu as the
 * portal anchor. Selecting an item calls onSelect and closes the list.
 */
export function SelectPill(props: SelectPillProps): unknown {
  const [open, setOpen] = react.useState(false)
  const pill = (
    <button
      type="button"
      className="dsh-li-selector"
      disabled={props.disabled}
      aria-haspopup="menu"
      aria-expanded={open}
      {...(props.id !== undefined ? { id: props.id } : {})}
      onClick={() => {
        if (!props.disabled) {
          setOpen(!open)
        }
      }}
    >
      {props.label}
      {props.Chevron ? <props.Chevron className="dsh-li-selector-chevron" /> : null}
    </button>
  )
  return (
    <props.Menu
      open={open}
      onClose={() => {
        setOpen(false)
      }}
      items={props.items}
      selectedId={props.selectedId}
      onSelect={(id: string) => {
        props.onSelect(id)
        setOpen(false)
      }}
      align="end"
      portal
      anchor={pill}
    />
  )
}
