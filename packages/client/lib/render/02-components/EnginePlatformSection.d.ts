/**
 * EnginePlatformSection is the Engine platform section: the checkout
 * directory and fork rows plus the build-method-dependent row (the Build
 * commands override in local build mode, the Docker tag override in docker
 * build mode, one at a time), each seeded with the engine's own default as
 * the placeholder. The values ride the draft's platform map, not the
 * config; the card keeps the platform driver.
 * @module dsh-plugin-local-infer/client/render/02-components/EnginePlatformSection
 */
import type { ReactNode } from 'react';
import type { LocalInferSummary, StoredPlatformConfig } from 'dsh-plugin-local-infer/ui';
import type { TextTable } from '../../text.ts';
type EngineEntry = LocalInferSummary['engines'][number];
export interface EnginePlatformSectionProps {
    enginePlatform: StoredPlatformConfig;
    engineEntry: EngineEntry | undefined;
    buildMode: string;
    onPlatform: (field: string, value: string | undefined) => void;
    help: boolean;
    t: TextTable;
}
/**
 * EnginePlatformSection renders the Engine platform section's header and
 * its input rows.
 */
export declare function EnginePlatformSection(props: EnginePlatformSectionProps): ReactNode;
export {};
//# sourceMappingURL=EnginePlatformSection.d.ts.map
