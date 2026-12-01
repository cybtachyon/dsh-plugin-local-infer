/**
 * The locale seam: the host locale service contract, the handle the cards
 * read the active locale through, and the useSyncExternalStore pair built
 * over the handle.
 *
 * The bootstrap (plugin.ts) keeps the handle current through the host
 * `locale` seam and hands it to each card factory, so a card draws the label
 * table for the active locale and re-renders on a locale switch. A host
 * without the locale plugin leaves the handle null and the cards read the
 * default ('') label table.
 * @module dsh-plugin-local-infer/client/render/locale
 */

/**
 * LocaleService is the host locale seam the card reads the active locale
 * from. The dsh-client-locale plugin provides a LocaleRuntime under the
 * `locale` seam: getSnapshot().active is the active locale id, and subscribe
 * notifies on a locale switch so the card re-renders its label table.
 */
export interface LocaleService {
  getSnapshot(): { active: string }
  subscribe(listener: () => void): () => void
}

/**
 * LocaleRef is the locale handle the card reads the active locale from. The
 * bootstrap (plugin.ts) keeps it current through the locale seam and hands it
 * to the card, so the card draws the label table for the active locale.
 */
export interface LocaleRef {
  current: LocaleService | null
}

/**
 * localeStores builds the useSyncExternalStore locale pair over the handle:
 * a subscribe that binds to the current seam (a no-op while it is null) and
 * a reader of the active locale id. Each card factory calls it once per
 * mount, so the closures stay stable across renders and the hook does not
 * re-subscribe.
 */
export function localeStores(localeRef: LocaleRef): {
  subscribeLocale: (onChange: () => void) => () => void
  readLocale: () => string
} {
  return {
    subscribeLocale: (onChange: () => void): (() => void) => {
      const locale = localeRef.current
      return locale ? locale.subscribe(onChange) : () => {}
    },
    readLocale: (): string => {
      const locale = localeRef.current
      return locale ? locale.getSnapshot().active : ''
    },
  }
}
