/**
 * JSX globals bridge for the React 19 types: @types/react 19 moved the JSX
 * namespace into `React.JSX` and stopped declaring the global one, while
 * this package compiles with the classic transform (`jsx: "react"`,
 * jsxFactory `react.createElement`: the card renders through the shell's
 * frozen platform module table, so react/jsx-runtime is not available and
 * must not be emitted). TypeScript still resolves JSX syntax through the
 * global namespace, so this type-only bridge re-exports the React.JSX
 * members as the globals. No runtime emit: a `.d.ts` contributes types
 * only, and the bundle keeps its two documented requires.
 */
import type * as React from 'react'

declare global {
  namespace JSX {
    type ElementType = React.JSX.ElementType
    type Element = React.JSX.Element
    type ElementClass = React.JSX.ElementClass
    type ElementAttributesProperty = React.JSX.ElementAttributesProperty
    type ElementChildrenAttribute = React.JSX.ElementChildrenAttribute
    type LibraryManagedAttributes<C, P> = React.JSX.LibraryManagedAttributes<C, P>
    type IntrinsicAttributes = React.JSX.IntrinsicAttributes
    type IntrinsicClassAttributes<T> = React.JSX.IntrinsicClassAttributes<T>
    type IntrinsicElements = React.JSX.IntrinsicElements
  }
}
