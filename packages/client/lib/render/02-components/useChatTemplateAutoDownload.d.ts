/**
 * The chat-template auto-download effect: fires the template download once
 * when the summary reports a selected template that is absent from the
 * model directory and the hf CLI is available, so a picked preset works out
 * of the box. A present template, a missing CLI (the System dependencies
 * box shows the command), an empty repo, and a download already in flight
 * all read as no-ops; the cell's pending guard is the double-fire
 * protection. The card owner (Card.tsx) calls the hook; the effect re-fires
 * only when the repo changes, the way the hand-written card's effect did.
 *
 * A hook is not a component, so it owns this file and keeps its name
 * (TASK-012). Defined at module level, not inside a render function, so
 * React keeps the effect's place in the card's hook list.
 * @module dsh-plugin-local-infer/client/render/02-components/useChatTemplateAutoDownload
 */
import type { CardStore } from '../../store/sync.ts';
/**
 * useChatTemplateAutoDownload fires the template download once when the
 * summary reports a selected template that is absent from the model
 * directory and the hf CLI is available, so a picked preset works out of
 * the box. A present template, a missing CLI (the System dependencies box
 * shows the command), an empty repo, and a download already in flight all
 * read as no-ops; the cell's pending guard is the double-fire protection.
 * The card owner (Card.tsx) calls the hook; the effect re-fires only when
 * the repo changes, the way the hand-written card's effect did.
 */
export declare function useChatTemplateAutoDownload(store: CardStore): void;
//# sourceMappingURL=useChatTemplateAutoDownload.d.ts.map
