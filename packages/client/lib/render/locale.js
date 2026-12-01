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
 * localeStores builds the useSyncExternalStore locale pair over the handle:
 * a subscribe that binds to the current seam (a no-op while it is null) and
 * a reader of the active locale id. Each card factory calls it once per
 * mount, so the closures stay stable across renders and the hook does not
 * re-subscribe.
 */
export function localeStores(localeRef) {
    return {
        subscribeLocale: (onChange) => {
            const locale = localeRef.current;
            return locale ? locale.subscribe(onChange) : () => { };
        },
        readLocale: () => {
            const locale = localeRef.current;
            return locale ? locale.getSnapshot().active : '';
        },
    };
}
//# sourceMappingURL=locale.js.map
