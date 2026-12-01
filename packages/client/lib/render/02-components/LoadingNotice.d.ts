/**
 * LoadingNotice is the card's load line: the card draws it while the read
 * model or the draft has not landed yet. A read-model note (the failed or
 * partial summary fetch) reads as the note plus the retry hint; with nothing
 * to say, the plain loading label shows.
 * @module dsh-plugin-local-infer/client/render/02-components/LoadingNotice
 */
import type { ReactNode } from 'react';
import type { TextTable } from '../../text.ts';
export interface LoadingNoticeProps {
    summaryNote: string;
    t: TextTable;
}
/** LoadingNotice renders the load line the card returns before its first ack. */
export declare function LoadingNotice(props: LoadingNoticeProps): ReactNode;
//# sourceMappingURL=LoadingNotice.d.ts.map
