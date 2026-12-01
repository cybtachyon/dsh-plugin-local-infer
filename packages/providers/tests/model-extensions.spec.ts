/**
 * model-extensions.spec.ts pins each engine adapter's declared model
 * artifact data against the baseline table measured at head 609bae2, so a
 * declaration edit that changes a Model dropdown is a deliberate act. The
 * table's three columns map to the declarations: "flat dir scan offers"
 * reads modelScanExtensions (files) plus the modelScanRepoDirectories
 * directory form (repo directories holding a `.safetensors` weight file),
 * "hub cache scan offers" and "local-name detect" read modelFileExtensions
 * (the local-artifact-name rule runs only in the adapters that call
 * isLocalArtifactName). The core model scans take these declarations as
 * data, never an engine id, so this table is the contract the scans read.
 *
 * Baseline table (measured at head 609bae2):
 * | engine    | flat dir scan offers          | hub cache scan offers      | local-name detect |
 * | --------- | ----------------------------- | -------------------------- | ----------------- |
 * | ninfer    | `.ninfer` files               | repos holding `.ninfer`    | `.ninfer`         |
 * | infernix  | `.ninfer` + `.infernix` files | repos holding either       | both              |
 * | llamacpp  | `.gguf` files                 | repos holding `.gguf`      | `.gguf`           |
 * | hyperqwen | directories holding `.safetensors` | repos holding `.safetensors` | none          |
 * | strata    | nothing                       | repos holding `.gguf`/`.safetensors` | none    |
 * | basalt    | nothing                       | repos holding `.basalt`    | `.basalt`         |
 */
import { describe, expect, it } from 'vitest'
import { BasaltAdapter } from '../src/engines/basalt/basaltAdapter.ts'
import { HyperQwenAdapter } from '../src/engines/hyperqwen/hyperqwenAdapter.ts'
import { InfernixAdapter } from '../src/engines/infernix/infernixAdapter.ts'
import { LlamaCppAdapter } from '../src/engines/llamacpp/llamacppAdapter.ts'
import { NInferAdapter } from '../src/engines/ninfer/ninferAdapter.ts'
import { StrataAdapter } from '../src/engines/strata/strataAdapter.ts'

describe('declared model artifact extensions', () => {
  it('ninfer loads, lists, and detects .ninfer artifacts', () => {
    const adapter = new NInferAdapter()
    expect(adapter.modelFileExtensions).toEqual(['.ninfer'])
    expect(adapter.modelScanExtensions).toEqual(['.ninfer'])
    expect(adapter.modelScanRepoDirectories).toBe(false)
  })

  it('infernix loads, lists, and detects .ninfer and .infernix artifacts', () => {
    const adapter = new InfernixAdapter()
    expect(adapter.modelFileExtensions).toEqual(['.ninfer', '.infernix'])
    expect(adapter.modelScanExtensions).toEqual(['.ninfer', '.infernix'])
    expect(adapter.modelScanRepoDirectories).toBe(false)
  })

  it('llamacpp loads, lists, and detects .gguf artifacts', () => {
    const adapter = new LlamaCppAdapter()
    expect(adapter.modelFileExtensions).toEqual(['.gguf'])
    expect(adapter.modelScanExtensions).toEqual(['.gguf'])
    expect(adapter.modelScanRepoDirectories).toBe(false)
  })

  it('hyperqwen scans .safetensors repos as directories and detects no local name', () => {
    const adapter = new HyperQwenAdapter()
    expect(adapter.modelFileExtensions).toEqual(['.safetensors'])
    expect(adapter.modelScanExtensions).toEqual([])
    expect(adapter.modelScanRepoDirectories).toBe(true)
  })

  it('strata loads .gguf and .safetensors caches but lists and detects nothing', () => {
    const adapter = new StrataAdapter()
    expect(adapter.modelFileExtensions).toEqual(['.gguf', '.safetensors'])
    expect(adapter.modelScanExtensions).toEqual([])
    expect(adapter.modelScanRepoDirectories).toBe(false)
  })

  it('basalt loads and detects .basalt artifacts but lists no scanned files', () => {
    const adapter = new BasaltAdapter()
    expect(adapter.modelFileExtensions).toEqual(['.basalt'])
    expect(adapter.modelScanExtensions).toEqual([])
    expect(adapter.modelScanRepoDirectories).toBe(false)
  })
})
