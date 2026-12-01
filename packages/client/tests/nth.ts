// nth returns one entry of a list the test built at runtime: the recorded
// fetch calls, the streams a route stub opened, the element tree's children.
// `noUncheckedIndexedAccess` types every `[index]` read as optional, so the
// read lands here once instead of an assertion at each site, and a run that
// produced fewer entries than the case assumes fails naming the length.
export function nth<T>(list: readonly T[], index: number): T {
  const item = list.at(index)
  if (item === undefined) {
    throw new Error(`expected item ${index} of a ${list.length}-item list`)
  }
  return item
}

// first returns the entry a predicate names from a list the test built at
// runtime: the nth guard for the predicate reads (find the select, find the
// button with a text) where an index is not the locator. A list holding no
// match fails naming the wanted entry.
export function first<T>(list: readonly T[], predicate: (item: T) => boolean, want: string): T {
  const item = list.find(predicate)
  if (item === undefined) {
    throw new Error(`no ${want} in a ${list.length}-item list`)
  }
  return item
}
