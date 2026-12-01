/**
 * LoadingNotice is the card's load line: the card draws it while the read
 * model or the draft has not landed yet. A read-model note (the failed or
 * partial summary fetch) reads as the note plus the retry hint; with nothing
 * to say, the plain loading label shows.
 * @module dsh-plugin-local-infer/client/render/02-components/LoadingNotice
 */

import type { ReactNode } from 'react'
import type { TextTable } from '../../text.ts'
import { react } from '../react.ts'

export interface LoadingNoticeProps {
  // The store's read-model note: '' when the last summary read had nothing
  // to report.
  summaryNote: string
  t: TextTable
}

/** LoadingNotice renders the load line the card returns before its first ack. */
export function LoadingNotice(props: LoadingNoticeProps): ReactNode {
  const { summaryNote, t } = props
  return <div>{summaryNote !== '' ? summaryNote + ' ' + t.retry : t.loading}</div>
}
