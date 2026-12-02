import * as reactModule from 'react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import {
  IconSelectPill,
  injectStyles,
  type IconSelectItem,
} from '../src/render/01-atoms/IconSelectPill.tsx'
import { setReactModule, type ReactLike } from '../src/store/useCardStore.ts'
import { first, nth } from './nth.ts'

// A renderer returns a React element (a plain object). The tests drive the
// element tree without a renderer, so no react-dom is needed.
type El = { type: unknown; props: Record<string, unknown> }
const el = (x: unknown): El => x as El

// The react internals the hook dispatcher stub plugs into.
const dispatcherHolder = (
  reactModule as unknown as {
    __SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED: {
      ReactCurrentDispatcher: { current: unknown }
    }
  }
).__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentDispatcher

function withDispatcher<T>(dispatcher: unknown, fn: () => T): T {
  const previous = dispatcherHolder.current
  dispatcherHolder.current = dispatcher
  try {
    return fn()
  } finally {
    dispatcherHolder.current = previous
  }
}

// The dispatcher the trigger tests drive: it keeps the open flag across
// renders, so a click re-render reads the fresh flag.
function makeOpenDispatcher() {
  let open = false
  const dispatcher = {
    useState: (initial: unknown) => {
      if (open === false && initial !== false) {
        open = initial as boolean
      }
      return [
        open,
        (update: boolean | ((prev: boolean) => boolean)) => {
          open = typeof update === 'function' ? (update as (prev: boolean) => boolean)(open) : update
        },
      ]
    },
    useRef: (initialValue: unknown) => ({ current: initialValue }),
    useEffect: () => {},
    useSyncExternalStore: (_subscribe: unknown, getSnapshot: () => unknown) => getSnapshot(),
  }
  return { dispatcher, isOpen: () => open }
}

// MenuStub stands in for the host's Menu component: the atom's return element
// carries the props the trigger hands it, so a test reads them back.
function MenuStub() {
  return null
}

const GlyphStub = () => null
const ChevronStub = () => null

const MODE_ITEMS: IconSelectItem[] = [
  { id: 'none', label: 'None' },
  { id: 'repo', label: 'In Repo', Glyph: GlyphStub },
]

// render drives the atom once and answers its element (the host Menu) plus
// the trigger anchor it carries.
function render(
  dispatcher: unknown,
  overrides: Partial<Parameters<typeof IconSelectPill>[0]> = {},
): El {
  return withDispatcher(dispatcher, () =>
    el(
      IconSelectPill({
        Menu: MenuStub,
        items: MODE_ITEMS,
        selectedId: 'none',
        label: 'None',
        onSelect: () => {},
        ...overrides,
      }),
    ),
  )
}

beforeAll(() => {
  setReactModule(reactModule as unknown as ReactLike)
})

describe('the icon-leading selector (render/01-atoms/IconSelectPill.tsx)', () => {
  it('hands the trigger anchor to the host Menu with the list and selection', () => {
    const { dispatcher } = makeOpenDispatcher()
    const rendered = render(dispatcher, {
      Chevron: ChevronStub,
      Glyph: GlyphStub,
      ariaLabel: 'Orchestrator mode: None',
      title: 'No orchestration directory for this chat',
    })
    expect(rendered.type).toBe(MenuStub)
    expect(rendered.props.open).toBe(false)
    expect(rendered.props.items).toHaveLength(2)
    expect(rendered.props.selectedId).toBe('none')
    // The composer seat opens upward and portals out of the composer row.
    expect(rendered.props.side).toBe('top')
    expect(rendered.props.portal).toBe(true)
    const anchor = el(rendered.props.anchor)
    expect(anchor.type).toBe('button')
    expect(anchor.props.className).toBe('dsh-li-icon-select-trigger')
    expect(anchor.props['aria-label']).toBe('Orchestrator mode: None')
    expect(anchor.props.title).toBe('No orchestration directory for this chat')
    expect(anchor.props['aria-haspopup']).toBe('menu')
    expect(anchor.props['aria-expanded']).toBe(false)
  })

  it('draws the leading glyph and the label inside the trigger', () => {
    const { dispatcher } = makeOpenDispatcher()
    const anchor = el(render(dispatcher, { Glyph: GlyphStub }).props.anchor)
    const children = anchor.props.children as unknown[]
    const iconSpan = first(
      children.filter((child) => child !== null && child !== undefined),
      (child) => el(child).props.className === 'dsh-li-icon-select-icon',
      'icon span',
    )
    expect(el(iconSpan).props['aria-hidden']).toBe('true')
    // The glyph artwork sits inside the aria-hidden box (one child, so react
    // keeps it as the element itself rather than an array).
    expect(el(el(iconSpan).props.children).type).toBe(GlyphStub)
    const labelSpan = first(
      children.filter((child) => child !== null && child !== undefined),
      (child) => el(child).props.className === 'dsh-li-icon-select-label',
      'label span',
    )
    expect(el(labelSpan).props.children).toBe('None')
  })

  it('draws no glyph box when the seed has no glyph', () => {
    const { dispatcher } = makeOpenDispatcher()
    const anchor = el(render(dispatcher).props.anchor)
    const classes = (anchor.props.children as unknown[])
      .filter((child) => child !== null && child !== undefined)
      .map((child) => el(child).props.className as string)
    // No icon class: the @container rule's :has() guard then keeps the label.
    expect(classes).not.toContain('dsh-li-icon-select-icon')
    expect(classes).toContain('dsh-li-icon-select-label')
  })

  it('gives a menu row its own glyph only when one is supplied', () => {
    const { dispatcher } = makeOpenDispatcher()
    const items = render(dispatcher).props.items as Array<Record<string, unknown>>
    // The row without a Glyph carries no icon key at all: the Menu reads an
    // absent icon and an empty icon slot differently.
    expect('icon' in nth(items, 0)).toBe(false)
    expect(el(nth(items, 1).icon).type).toBe(GlyphStub)
  })

  it('toggles the open flag on a trigger click and rotates the chevron', () => {
    const { dispatcher, isOpen } = makeOpenDispatcher()
    const rendered = render(dispatcher, { Chevron: ChevronStub })
    expect(isOpen()).toBe(false)
    // Click the trigger: it flips the open flag.
    ;(el(rendered.props.anchor).props.onClick as () => void)()
    expect(isOpen()).toBe(true)
    // The re-render reads the fresh flag into the Menu and the chevron class.
    const again = render(dispatcher, { Chevron: ChevronStub })
    expect(again.props.open).toBe(true)
    const chevron = first(
      (el(again.props.anchor).props.children as unknown[]).filter(
        (child) => child !== null && child !== undefined,
      ),
      (child) => (el(child).props.className as string).startsWith('dsh-li-icon-select-chevron'),
      'chevron span',
    )
    expect(el(chevron).props.className).toBe(
      'dsh-li-icon-select-chevron dsh-li-icon-select-chevron-open',
    )
  })

  it('quiet puts the dimmed class on the trigger', () => {
    const { dispatcher } = makeOpenDispatcher()
    const anchor = el(render(dispatcher, { quiet: true }).props.anchor)
    expect(anchor.props.className).toBe('dsh-li-icon-select-trigger dsh-li-icon-select-quiet')
  })

  it('selecting a row calls onSelect and closes the list', () => {
    const { dispatcher, isOpen } = makeOpenDispatcher()
    const onSelect = vi.fn()
    const rendered = render(dispatcher, { onSelect })
    // Open, then select through the Menu's onSelect.
    ;(el(rendered.props.anchor).props.onClick as () => void)()
    expect(isOpen()).toBe(true)
    ;(rendered.props.onSelect as (id: string) => void)('repo')
    expect(onSelect).toHaveBeenCalledWith('repo')
    expect(isOpen()).toBe(false)
  })

  it('closes the list through the Menu onClose', () => {
    const { dispatcher, isOpen } = makeOpenDispatcher()
    const rendered = render(dispatcher)
    ;(el(rendered.props.anchor).props.onClick as () => void)()
    expect(isOpen()).toBe(true)
    ;(rendered.props.onClose as () => void)()
    expect(isOpen()).toBe(false)
  })

  it('does not toggle while the trigger is disabled', () => {
    const { dispatcher, isOpen } = makeOpenDispatcher()
    const anchor = el(render(dispatcher, { disabled: true }).props.anchor)
    expect(anchor.props.disabled).toBe(true)
    ;(anchor.props.onClick as () => void)()
    expect(isOpen()).toBe(false)
  })
})

describe('the composer trigger style injection (render/01-atoms/IconSelectPill.tsx injectStyles)', () => {
  it('is a no-op on a host without a document', () => {
    expect(typeof (globalThis as Record<string, unknown>).document).toBe('undefined')
    expect(() => injectStyles()).not.toThrow()
  })

  it('injects the trigger CSS once and skips a second call', () => {
    const created: Array<{ id: string; textContent: string }> = []
    const byId = new Map<string, unknown>()
    const doc = {
      getElementById: (id: string) => byId.get(id) ?? null,
      createElement: (tag: string) => {
        const style = { id: '', textContent: '', tagName: tag }
        created.push(style)
        return style
      },
      head: {
        appendChild(style: { id: string }) {
          byId.set(style.id, style)
        },
      },
    }
    vi.stubGlobal('document', doc)
    try {
      injectStyles()
      expect(created).toHaveLength(1)
      expect(nth(created, 0).id).toBe('dsh-local-infer-icon-select-styles')
      const css = nth(created, 0).textContent
      // The narrow-row collapse, and the :has() guard that keeps the label
      // when the seed carries no glyph.
      expect(css).toContain(
        '@container (width<=460px){.dsh-li-icon-select-trigger:has(.dsh-li-icon-select-icon) .dsh-li-icon-select-label{display:none}}',
      )
      expect(css).toContain('.dsh-li-icon-select-quiet{color:var(--dsw-alias-label-dimmed')
      expect(css).toContain('.dsh-li-icon-select-label{min-width:0;white-space:nowrap')
      // The caret tone matches the host permission control's chevron (the
      // caption step), and the glyph box keeps the neighbor's 14 px size.
      expect(css).toContain(
        '.dsh-li-icon-select-chevron{flex:none;display:inline-flex;color:var(--dsw-alias-label-caption',
      )
      expect(css).toContain('.dsh-li-icon-select-icon svg{width:14px;height:14px}')
      injectStyles()
      expect(created).toHaveLength(1)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
