/**
 * The primitives seed seam: the module-scope ref the guarded primitive
 * renderers draw the host's @deepseek-ai/dsh-client-ui-primitives seed from,
 * plus its accessors.
 *
 * The seed is resolved once by the bootstrap (mountCard in plugin.ts) and
 * handed in through setPrimitivesModule. A missing seed is a fallback, not an
 * error: the ref stays null and every renderer draws its native control, so
 * the card renders on a host whose platform table predates the seed.
 * @module dsh-plugin-local-infer/client/render/primitives-seam
 */
// The seed the bootstrap resolved. It stays null until setPrimitivesModule
// runs, so a render before the bootstrap wired it draws the native controls.
let primitivesRef = null;
/**
 * setPrimitivesModule hands the bootstrap's resolved primitives seed to the
 * renderers. mountCard calls it after its require of the seed, passing null
 * when the seed is absent (the native-control fallback).
 */
export function setPrimitivesModule(primitives) {
    primitivesRef = primitives;
}
/** getPrimitivesModule returns the resolved seed, or null for the fallback. */
export function getPrimitivesModule() {
    return primitivesRef;
}
/**
 * getPrimitivesComponent returns one seed member proven callable, or null
 * when the seed is absent or the member is not a function. Every guarded
 * renderer asks through it, so the typeof guard (a missing seed is a
 * fallback, not an error) lives here once; the renderer draws its native
 * control on null.
 */
export function getPrimitivesComponent(name) {
    const member = primitivesRef?.[name];
    return typeof member === 'function' ? member : null;
}
//# sourceMappingURL=primitives-seam.js.map
