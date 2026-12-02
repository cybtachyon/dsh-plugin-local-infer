import * as reactModule from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import {
  ORCHESTRATION_NO_PICK,
  type OrchestratorSessionModeModel,
} from '../src/api/routes.ts'
import { IconSelectPill } from '../src/render/01-atoms/IconSelectPill.tsx'
import {
  orchestrationModeControl,
  type OrchestrationModeControlProps,
} from '../src/render/03-layouts/OrchestrationModeControl.tsx'
import type { LocaleRef } from '../src/render/locale.ts'
import { setPrimitivesModule } from '../src/render/primitives-seam.ts'
import { setReactModule, type ReactLike } from '../src/store/useCardStore.ts'
import { TEXT } from '../src/text.ts'
import { first, nth } from './nth.ts'

const t = TEXT.en

// A renderer returns a React element (a plain object). The tests drive the
// element tree without a renderer, so no react-dom is needed.
type El = { type: unknown; props: Record<string, unknown> }
const el = (x: unknown): El => x as El

// children flattens the element's children (a single child, an array, or a
// nested JSX map array) into elements, dropping the nulls a conditional
// branch emits.
function children(e: El): El[] {
  const c = e.props.children
  if (c === undefined || c === null) {
    return []
  }
  const list = Array.isArray(c) ? c : [c]
  return list
    .flatMap((x): unknown[] => (Array.isArray(x) ? x : [x]))
    .filter((x): x is unknown => x !== null && x !== undefined)
    .map(el)
}

// optionValues reads the native select branch's option values, in order.
function optionValues(select: El): string[] {
  return children(select).map((option) => String(option.props.value))
}

// optionLabels reads the native select branch's option labels, in order.
function optionLabels(select: El): string[] {
  return children(select).map((option) => {
    const c = option.props.children
    return Array.isArray(c) ? c.map(String).join('') : String(c ?? '')
  })
}

// The react internals the hook dispatcher stub plugs into. React 18's hooks
// are thin wrappers that delegate to ReactCurrentDispatcher.current, so a
// stub dispatcher drives the shim's hook delegates.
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

// The dispatcher the control's tests drive: two useState slots (the settled
// model, the pending pick), one useRef (the fetch epoch), and the one useEffect
// the session read arms. The slots keep their value across renders the way
// React's hook list does; resetForRerender rewinds the call index.
function makeDispatcher() {
  const slots: Array<{ value: unknown } | undefined> = []
  const refs: Array<{ current: unknown } | undefined> = []
  let stateCall = 0
  let refCall = 0
  let armed: (() => void | (() => void)) | null = null
  let cleanup: (() => void) | null = null
  const dispatcher = {
    useState: (initial: unknown) => {
      const index = stateCall
      stateCall += 1
      if (slots[index] === undefined) {
        slots[index] = { value: initial }
      }
      const slot = slots[index] as { value: unknown }
      return [
        slot.value,
        (update: unknown) => {
          slot.value =
            typeof update === 'function'
              ? (update as (prev: unknown) => unknown)(slot.value)
              : update
        },
      ]
    },
    useRef: (initialValue: unknown) => {
      const index = refCall
      refCall += 1
      if (refs[index] === undefined) {
        refs[index] = { current: initialValue }
      }
      return refs[index] as { current: unknown }
    },
    useEffect: (effectFn: () => void | (() => void)) => {
      armed = effectFn
    },
    useSyncExternalStore: (_subscribe: unknown, getSnapshot: () => unknown) => getSnapshot(),
  }
  return {
    dispatcher,
    resetForRerender: (): void => {
      stateCall = 0
      refCall = 0
    },
    // runEffect runs the effect the newest render armed (React re-arms it when
    // the sessionId dep changes) and remembers the cleanup it returned.
    runEffect: (): void => {
      const returned = armed === null ? undefined : armed()
      cleanup = typeof returned === 'function' ? returned : null
    },
    // runCleanup runs that cleanup, the way a dep change or an unmount does.
    runCleanup: (): void => {
      if (cleanup !== null) {
        cleanup()
        cleanup = null
      }
    },
  }
}

function localeRef(active: string): LocaleRef {
  return {
    current: {
      getSnapshot: () => ({ active }),
      subscribe: () => () => {},
    },
  }
}

// The host components the composer seat draws. Each glyph stub is a distinct
// function so a test can read which row's glyph the trigger picked up.
function MenuStub() {
  return null
}
function ChevronStub() {
  return null
}
function NoneGlyph() {
  return null
}
function RepoGlyph() {
  return null
}
function TempGlyph() {
  return null
}
function OverrideGlyph() {
  return null
}

// seedPrimitives hands the seam the six members the control asks for. A null
// seed is the primitives-free host: the control falls back to the native
// select.
function seedPrimitives(): void {
  setPrimitivesModule({
    Menu: MenuStub,
    IconChevronDownOutlineRegular: ChevronStub,
    IconCloseCircleFillRegular: NoneGlyph,
    IconBranchOutlineRegular: RepoGlyph,
    IconClockOutlineRegular: TempGlyph,
    IconFolderOpenOutlineRegular: OverrideGlyph,
  })
}

const SESSION = 'chat-1'
const SESSION_ROUTE = '/local-infer/orchestrator/session-mode'
const SAVE_ROUTE = '/local-infer/orchestrator/session-mode/save'

function jsonAnswer(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

// modeModel builds one session-mode answer. The defaults read as chat-1's own
// 'temp' pick over a 'repo' package setting, so each test patches only the
// field its case is about.
function modeModel(patch: Partial<OrchestratorSessionModeModel> = {}): OrchestratorSessionModeModel {
  return {
    sessionId: SESSION,
    sessionMode: 'temp',
    configuredMode: 'repo',
    effectiveMode: 'temp',
    injected: true,
    orchestrationDir: '/tmp/orchestration',
    orchestrationDirOverride: '',
    ...patch,
  }
}

// deferredFetch stubs the global fetch with a queue the test settles by hand:
// one entry per request, each carrying the respond/fail knobs. A control test
// needs it because the read and the save answer land in an order the test
// picks, not the order they were sent.
function deferredFetch(): Array<{
  url: string
  init?: RequestInit | undefined
  respond: (body: unknown, status?: number) => void
  fail: () => void
}> {
  const calls: Array<{
    url: string
    init?: RequestInit | undefined
    respond: (body: unknown, status?: number) => void
    fail: () => void
  }> = []
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    let respondWith: (response: Response) => void = () => {}
    let failWith: (error: unknown) => void = () => {}
    const response = new Promise<Response>((resolve, reject) => {
      respondWith = resolve
      failWith = reject
    })
    calls.push({
      url,
      ...(init === undefined ? {} : { init }),
      respond: (body, status = 200) => {
        respondWith(jsonAnswer(body, status))
      },
      fail: () => {
        failWith(new Error('network down'))
      },
    })
    return response
  })
  vi.stubGlobal('fetch', fetchMock)
  return calls
}

// flush drains the microtask and macrotask queue, so a settled fetch has run
// its .then handler (and the setModel it carries) before the next render.
async function flush(): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, 0)
  })
}

beforeAll(() => {
  setReactModule(reactModule as unknown as ReactLike)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  setPrimitivesModule(null)
})

// mountControl renders the control once under a fresh dispatcher and answers
// the drives the tests need: rerender (a fresh element from the same hook
// state), runEffect and runCleanup (the session read's arms and retire).
function mountControl(props: OrchestrationModeControlProps) {
  const Component = orchestrationModeControl(null, localeRef('en'))
  const { dispatcher, resetForRerender, runEffect, runCleanup } = makeDispatcher()
  const render = (): unknown => {
    resetForRerender()
    return withDispatcher(dispatcher, () => Component(props))
  }
  return { render, runEffect, runCleanup }
}

// openChat mounts, arms the session read, settles it with one answer, and
// answers the settled element plus the rerender drive.
async function openChat(
  props: OrchestrationModeControlProps,
  answer: OrchestratorSessionModeModel,
): Promise<{ control: () => El; rerender: () => unknown }> {
  const calls = deferredFetch()
  const mounted = mountControl(props)
  mounted.render()
  mounted.runEffect()
  const read = first(calls, (call) => call.url.startsWith(SESSION_ROUTE), 'a session-mode read')
  read.respond(answer)
  await flush()
  const control = (): El => el(mounted.render())
  return { control, rerender: mounted.render }
}

describe('the composer chat-mode control (render/03-layouts/OrchestrationModeControl.tsx)', () => {
  it('renders nothing and reads nothing with no session', () => {
    const calls = deferredFetch()
    const { render, runEffect } = mountControl({})
    expect(render()).toBeNull()
    runEffect()
    expect(calls).toHaveLength(0)
  })

  it('renders nothing while the session read is still in flight', () => {
    const calls = deferredFetch()
    const { render, runEffect } = mountControl({ sessionId: SESSION })
    render()
    runEffect()
    expect(calls).toHaveLength(1)
    expect(render()).toBeNull()
  })

  it('shows the pick this chat made once the read settles', async () => {
    seedPrimitives()
    const { control } = await openChat(
      { sessionId: SESSION },
      modeModel({ sessionMode: 'temp', configuredMode: 'repo' }),
    )
    const rendered = control()
    expect(rendered.type).toBe(IconSelectPill)
    expect(rendered.props.selectedId).toBe('temp')
    expect(rendered.props.label).toBe(t.orchestratorModeTemp)
    // The trigger draws the selected row's glyph, and the composer opens
    // upward through the atom's Menu.
    expect(rendered.props.Glyph).toBe(TempGlyph)
    expect(rendered.props.quiet).toBe(false)
    expect(rendered.props.disabled).toBe(false)
    const items = rendered.props.items as Array<{ id: string; label: string; Glyph: unknown }>
    // The host's ORCHESTRATION_SESSION_MODES order: None first, then the
    // three artifact locations, each with its own glyph.
    expect(items.map((item) => item.id)).toEqual(['none', 'repo', 'temp', 'override'])
    expect(items.map((item) => item.label)).toEqual([
      t.orchestratorModeNone,
      t.orchestratorModeRepo,
      t.orchestratorModeTemp,
      t.orchestratorModeOverride,
    ])
    expect(items.map((item) => item.Glyph)).toEqual([
      NoneGlyph,
      RepoGlyph,
      TempGlyph,
      OverrideGlyph,
    ])
    expect(rendered.props.ariaLabel).toBe(
      `${t.orchestratorModeAria}: ${t.orchestratorModeTemp}`,
    )
    // An injecting chat names the directory the host resolved, and this chat
    // made the pick itself, so no settings marker rides along.
    expect(rendered.props.title).toBe(`${t.orchestratorModeDirNote} /tmp/orchestration`)
  })

  it('shows the plug-in setting, with its marker, while the chat has no pick', async () => {
    seedPrimitives()
    const { control } = await openChat(
      { sessionId: SESSION },
      modeModel({
        sessionMode: ORCHESTRATION_NO_PICK,
        configuredMode: 'repo',
        effectiveMode: 'repo',
      }),
    )
    const rendered = control()
    expect(rendered.props.selectedId).toBe('repo')
    expect(rendered.props.label).toBe(t.orchestratorModeRepo)
    expect(rendered.props.Glyph).toBe(RepoGlyph)
    expect(rendered.props.title).toBe(
      `${t.orchestratorModeDirNote} /tmp/orchestration ${t.orchestratorModeFromSettings}`,
    )
  })

  it('posts a none pick and settles the trigger to the quiet state', async () => {
    seedPrimitives()
    const calls = deferredFetch()
    const mounted = mountControl({ sessionId: SESSION })
    mounted.render()
    mounted.runEffect()
    const read = first(calls, (call) => call.url.startsWith(SESSION_ROUTE), 'a session-mode read')
    read.respond(modeModel({ sessionMode: 'temp' }))
    await flush()

    // Pick None: the pending marker shows at once and disables the control.
    const before = el(mounted.render())
    ;(before.props.onSelect as (id: string) => void)('none')
    const saving = el(mounted.render())
    expect(saving.props.selectedId).toBe('none')
    expect(saving.props.disabled).toBe(true)
    const save = first(calls, (call) => call.url === SAVE_ROUTE, 'a session-mode save')
    expect(JSON.parse(String(save.init?.body))).toEqual({ session: SESSION, mode: 'none' })

    // The answer replaces the whole model: the chat injects nothing, so the
    // trigger goes quiet and its tooltip says so.
    save.respond(
      modeModel({
        sessionMode: 'none',
        effectiveMode: 'none',
        injected: false,
        orchestrationDir: '',
      }),
    )
    await flush()
    const settled = el(mounted.render())
    expect(settled.props.selectedId).toBe('none')
    expect(settled.props.disabled).toBe(false)
    expect(settled.props.quiet).toBe(true)
    expect(settled.props.Glyph).toBe(NoneGlyph)
    expect(settled.props.title).toBe(t.orchestratorModeOffNote)
  })

  it('refetches for a second session and drops the first answer', async () => {
    seedPrimitives()
    const calls = deferredFetch()
    const Component = orchestrationModeControl(null, localeRef('en'))
    const { dispatcher, resetForRerender, runEffect, runCleanup } = makeDispatcher()
    const renderFor = (props: OrchestrationModeControlProps): unknown => {
      resetForRerender()
      return withDispatcher(dispatcher, () => Component(props))
    }
    renderFor({ sessionId: SESSION })
    runEffect()
    const firstRead = nth(calls, 0)
    // The composer switches chats: the retired read's cleanup runs and the
    // new session arms its own.
    runCleanup()
    renderFor({ sessionId: 'chat-2' })
    runEffect()
    expect(calls).toHaveLength(2)
    const secondRead = nth(calls, 1)
    expect(secondRead.url).toContain('session=chat-2')

    // The previous chat's answer arrives: it names chat-1, so it never paints
    // this seat.
    firstRead.respond(modeModel({ sessionId: SESSION, sessionMode: 'override' }))
    await flush()
    expect(renderFor({ sessionId: 'chat-2' })).toBeNull()

    nth(calls, 1).respond(
      modeModel({ sessionId: 'chat-2', sessionMode: 'repo', effectiveMode: 'repo' }),
    )
    await flush()
    const settled = el(renderFor({ sessionId: 'chat-2' }))
    expect(settled.props.selectedId).toBe('repo')
    expect(settled.props.Glyph).toBe(RepoGlyph)
  })

  it('drops an answer that arrives after the seat retired', () => {
    seedPrimitives()
    const calls = deferredFetch()
    const Component = orchestrationModeControl(null, localeRef('en'))
    const { dispatcher, resetForRerender, runEffect, runCleanup } = makeDispatcher()
    const renderFor = (): unknown => {
      resetForRerender()
      return withDispatcher(dispatcher, () => Component({ sessionId: SESSION }))
    }
    renderFor()
    runEffect()
    // The seat retires (a chat switch or an unmount): its epoch is burned, so
    // the answer of its own read names the right chat and still must not land.
    runCleanup()
    nth(calls, 0).respond(modeModel())
    // Drain the settled read's handler synchronously enough for the stub
    // hook state: a landing setModel would show up in the next render.
    return flush().then(() => {
      expect(renderFor()).toBeNull()
    })
  })

  it('falls back to the stored view and logs when the save fails', async () => {
    seedPrimitives()
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const calls = deferredFetch()
    const mounted = mountControl({ sessionId: SESSION })
    mounted.render()
    mounted.runEffect()
    first(calls, (call) => call.url.startsWith(SESSION_ROUTE), 'a session-mode read').respond(
      modeModel({ sessionMode: 'temp' }),
    )
    await flush()
    ;(el(mounted.render()).props.onSelect as (id: string) => void)('override')
    const save = first(calls, (call) => call.url === SAVE_ROUTE, 'a session-mode save')
    save.respond({ error: 'mode must be none | repo | temp | override' }, 400)
    await flush()
    // The rejected pick clears its marker, so the trigger reads the stored
    // view again (still In Temp) rather than a pick that never landed.
    const after = el(mounted.render())
    expect(after.props.selectedId).toBe('temp')
    expect(after.props.disabled).toBe(false)
    expect(errorSpy).toHaveBeenCalledTimes(1)
    expect(errorSpy.mock.calls[0]?.[0]).toContain('orchestrator session mode save failed')
  })

  it('stays quiet when a retired read fails', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const calls = deferredFetch()
    const mounted = mountControl({ sessionId: SESSION })
    mounted.render()
    mounted.runEffect()
    mounted.runCleanup()
    nth(calls, 0).fail()
    // The failure of a retired read belongs to no live seat, so it logs
    // nothing: the switch, not this read, is what the composer moved on from.
    return flush().then(() => {
      expect(errorSpy).not.toHaveBeenCalled()
    })
  })

  it('drops a save answer that lands after a chat switch', async () => {
    seedPrimitives()
    const calls = deferredFetch()
    const Component = orchestrationModeControl(null, localeRef('en'))
    const { dispatcher, resetForRerender, runEffect, runCleanup } = makeDispatcher()
    const renderFor = (props: OrchestrationModeControlProps): unknown => {
      resetForRerender()
      return withDispatcher(dispatcher, () => Component(props))
    }
    renderFor({ sessionId: SESSION })
    runEffect()
    nth(calls, 0).respond(modeModel({ sessionMode: 'temp' }))
    await flush()
    // Pick In Override in chat-1, then switch chats before the answer lands.
    ;(el(renderFor({ sessionId: SESSION })).props.onSelect as (id: string) => void)('override')
    runCleanup()
    renderFor({ sessionId: 'chat-2' })
    runEffect()
    // The order of the recorded calls: [0] chat-1's read, [1] the pending
    // save, [2] chat-2's read.
    nth(calls, 2).respond(modeModel({ sessionId: 'chat-2', sessionMode: 'repo' }))
    await flush()
    expect(el(renderFor({ sessionId: 'chat-2' })).props.selectedId).toBe('repo')

    // chat-1's save answer arrives last: it must not blank or repaint chat-2.
    nth(calls, 1).respond(
      modeModel({ sessionId: SESSION, sessionMode: 'override', effectiveMode: 'override' }),
    )
    await flush()
    const after = el(renderFor({ sessionId: 'chat-2' }))
    expect(after.props.selectedId).toBe('repo')
  })

  it('renders nothing when the answer names another chat', async () => {
    seedPrimitives()
    // The read is still the live one (its epoch stands), but the answer
    // carries some other chat's id: another chat's pick never paints this
    // seat, so the composer stays off rather than showing a stranger.
    const { control } = await openChat(
      { sessionId: SESSION },
      modeModel({ sessionId: 'chat-9', sessionMode: 'override' }),
    )
    expect(control()).toBeNull()
  })

  it('renders nothing and logs when the read fails', async () => {    seedPrimitives()
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const calls = deferredFetch()
    const mounted = mountControl({ sessionId: SESSION })
    mounted.render()
    mounted.runEffect()
    const read = first(calls, (call) => call.url.startsWith(SESSION_ROUTE), 'a session-mode read')
    read.fail()
    await flush()
    expect(mounted.render()).toBeNull()
    // The configured default keeps applying, so the failure is reported once
    // and the seat stays off.
    expect(errorSpy).toHaveBeenCalledTimes(1)
    expect(errorSpy.mock.calls[0]?.[0]).toContain('orchestrator session mode read failed')
  })

  it('renders the native select on a primitives-free host', async () => {
    // No setPrimitivesModule: the seam is null, so the guarded fallback draws
    // the browser select with the same four rows.
    const { control } = await openChat(
      { sessionId: SESSION },
      modeModel({ sessionMode: 'temp' }),
    )
    const select = control()
    expect(select.type).toBe('select')
    expect(optionValues(select)).toEqual(['none', 'repo', 'temp', 'override'])
    expect(optionLabels(select)).toEqual([
      t.orchestratorModeNone,
      t.orchestratorModeRepo,
      t.orchestratorModeTemp,
      t.orchestratorModeOverride,
    ])
    expect(select.props.value).toBe('temp')
  })
})
