/**
 * The Select atom: the guarded dropdown field renderer, drawing the DSH Menu
 * pill (through SelectPill) when the host provides the primitives and the
 * native select it replaces otherwise.
 *
 * The seed is read through the seam (../primitives-seam.ts) at call time, so a
 * missing seed is a fallback, not an error: the native select renders on a host
 * whose platform table predates the seed.
 * @module dsh-plugin-local-infer/client/render/01-atoms/Select
 */

import type { ReactNode } from 'react'
import { INPUT_STYLE } from '../00-global/tokens.ts'
import { getPrimitivesModule } from '../primitives-seam.ts'
import { react } from '../react.ts'
import { injectStyles, SelectPill, type SelectItem } from '../SelectPill.tsx'

// One dropdown field. The DSH Menu pill when the host seeds the primitives,
// the native select it replaces otherwise. `items` are {id, label} rows;
// `value` is the selected id; `onSelect` receives the chosen id (an empty id
// clears the value, the native fallback's '' option behavior). `id` is the
// control's element id: the row's label associates through it with htmlFor,
// so a screen reader names the control from the label.
export interface SelectOpts {
  label: string
  items: SelectItem[]
  value: string
  onSelect: (id: string) => void
  disabled?: boolean
  id?: string
}

export function renderSelect(opts: SelectOpts): ReactNode {
  const primitives = getPrimitivesModule()
  if (primitives && typeof primitives.Menu === 'function') {
    injectStyles()
    return react.createElement(SelectPill, {
      Menu: primitives.Menu,
      Chevron: primitives.IconChevronDownOutlineRegular,
      label: opts.label,
      items: opts.items,
      selectedId: opts.value,
      onSelect: opts.onSelect,
      disabled: opts.disabled === true,
      id: opts.id,
    }) as ReactNode
  }
  return react.createElement(
    'select',
    {
      style: INPUT_STYLE,
      value: opts.value,
      disabled: opts.disabled === true,
      onChange: (event: { target: { value: string } }) => opts.onSelect(event.target.value),
      ...(opts.disabled === true ? { opacity: 0.5 } : {}),
      ...(opts.id !== undefined ? { id: opts.id } : {}),
    },
    ...opts.items.map((item) =>
      react.createElement('option', { key: item.id, value: item.id }, item.label),
    ),
  ) as ReactNode
}
