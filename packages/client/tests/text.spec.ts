import { afterEach, describe, expect, it } from 'vitest'
import { TEXT, labels } from '../src/text.ts'

/**
 * The locale selector reads document.documentElement.lang and
 * navigator.language, which the node test environment only half provides:
 * there is no document, and Node 21+ defines navigator as a getter-only
 * global. Each fallback test therefore installs stubs on globalThis and the
 * teardown removes them.
 */

function stubDocument(lang: string): void {
  ;(globalThis as Record<string, unknown>).document = {
    documentElement: { lang },
  }
}

function stubNavigator(language: string): void {
  Object.defineProperty(globalThis, 'navigator', {
    value: { language },
    configurable: true,
  })
}

describe('client text (text.ts)', () => {
  afterEach(() => {
    delete (globalThis as Record<string, unknown>).document
    delete (globalThis as Record<string, unknown>).navigator
  })

  it('selects the zh table for a zh-prefix locale', () => {
    expect(labels('zh-CN')).toBe(TEXT.zh)
    expect(labels('zh')).toBe(TEXT.zh)
    // The selector lowercases before the prefix check.
    expect(labels('ZH-TW')).toBe(TEXT.zh)
  })

  it('selects the en table for a non-zh locale', () => {
    expect(labels('en-US')).toBe(TEXT.en)
    expect(labels('fr')).toBe(TEXT.en)
  })

  it('falls back to the document lang when the active locale is empty', () => {
    stubDocument('zh-CN')
    expect(labels()).toBe(TEXT.zh)
    expect(labels(null)).toBe(TEXT.zh)
    stubDocument('en-US')
    expect(labels(undefined)).toBe(TEXT.en)
  })

  it('falls back to the browser language when the document lang is empty', () => {
    stubDocument('')
    stubNavigator('zh-TW')
    expect(labels()).toBe(TEXT.zh)
    stubNavigator('en-US')
    expect(labels()).toBe(TEXT.en)
  })

  it('defaults to en when no locale source is available', () => {
    stubDocument('')
    stubNavigator('')
    expect(labels()).toBe(TEXT.en)
  })

  it('keeps the zh table key-complete against en', () => {
    expect(Object.keys(TEXT.zh).sort()).toEqual(Object.keys(TEXT.en).sort())
  })

  it('reads the Get separator as "Getting engine and model..."', () => {
    // The separator the Get button seeds and the get route persists to the
    // log file, so the Logs section and the log file read the run as a fresh
    // process section.
    expect(TEXT.en.getting).toBe('Getting engine and model...')
    expect(TEXT.zh.getting).toBe('获取引擎和模型中…')
  })

  it('keeps the orchestration dir copy fixed', () => {
    // The drop-down copy, its three-line help, and the supported-tokens line
    // are fixed by the request (PLAN-orchestration-dir), so the literals are
    // pinned here rather than cross-checked against the render. The help's
    // newlines are the line breaks the note style renders with pre-line.
    expect(TEXT.en.orchestratorDirLabel).toBe(
      'Default for storing orchestration markdown artifacts:',
    )
    expect(TEXT.en.orchestratorDirRepo).toBe(
      'In Repo: As portable markdown files with docs commits',
    )
    expect(TEXT.en.orchestratorDirTemp).toBe('In Temp: /tmp files that do not persist')
    expect(TEXT.en.orchestratorDirOverride).toBe('In Override: A dedicated directory:')
    expect(TEXT.en.orchestratorDirOverrideLabel).toBe('Orchestration Directory Override')
    expect(TEXT.en.orchestratorDirHelp).toBe(
      'In Repo is more portable and resumable.\n' +
        'In Temp adds less clutter but is difficult to port or resume.\n' +
        'If Override is not set, but selected, it will fall back to /tmp.',
    )
    expect(TEXT.en.orchestratorPromptTokensHelp).toBe(
      'Supported tokens: {{orchestration-dir}}, {{orchestration-commit-rule}}',
    )
  })

  it('keeps the composer mode copy fixed', () => {
    // The composer drop-down's short option names and its note lines are
    // fixed by PLAN-orchestrator-composer (TASK-006); they pair with the
    // card's longer orchestratorDir* strings pinned above.
    expect(TEXT.en.orchestratorModeNone).toBe('None')
    expect(TEXT.en.orchestratorModeRepo).toBe('In Repo')
    expect(TEXT.en.orchestratorModeTemp).toBe('In Temp')
    expect(TEXT.en.orchestratorModeOverride).toBe('In Override')
    expect(TEXT.en.orchestratorModeAria).toBe('Orchestrator mode for this chat')
    expect(TEXT.en.orchestratorModeDirNote).toBe(
      'Orchestration artifacts for this chat go to:',
    )
    expect(TEXT.en.orchestratorModeOffNote).toBe(
      'This chat gets no Orchestrator instructions.',
    )
    expect(TEXT.en.orchestratorModeFromSettings).toBe('(from the plug-in settings)')
    expect(TEXT.en.orchestratorDirSessionNote).toBe(
      'Any chat can override this default from its own composer; a chat set ' +
        'to None gets no Orchestrator instructions.',
    )
  })
})
