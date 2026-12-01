/**
 * EnginePlatformSection is the Engine platform section: the checkout
 * directory and fork rows plus the build-method-dependent row (the Build
 * commands override in local build mode, the Docker tag override in docker
 * build mode, one at a time), each seeded with the engine's own default as
 * the placeholder. The values ride the draft's platform map, not the
 * config; the card keeps the platform driver.
 * @module dsh-plugin-local-infer/client/render/02-components/EnginePlatformSection
 */
import { LABEL_STYLE, ROW_STYLE, SECTION_STYLE } from "../00-global/tokens.js";
import { HelpRow } from "../01-atoms/HelpRow.js";
import { TextInput } from "../01-atoms/TextInput.js";
import { react } from "../react.js";
/**
 * EnginePlatformSection renders the Engine platform section's header and
 * its input rows.
 */
export function EnginePlatformSection(props) {
    const { enginePlatform, engineEntry, buildMode, onPlatform, help, t } = props;
    return (react.createElement("div", null,
        react.createElement("div", { style: SECTION_STYLE }, t.enginePlatform),
        react.createElement("div", { style: ROW_STYLE },
            react.createElement("label", { style: LABEL_STYLE }, t.engineDirectory),
            react.createElement(TextInput, { value: typeof enginePlatform.engineDirectory === 'string'
                    ? enginePlatform.engineDirectory
                    : '',
                // An empty field means the plugin's default checkout home
                // (~/.cache/dsh/infer/<engine>): the placeholder names the real
                // path so the effective location shows without being stored into
                // the platform config.
                placeholder: engineEntry?.defaultEngineDirectory !== undefined
                    ? engineEntry.defaultEngineDirectory
                    : t.dirPlaceholder, onChange: (value) => onPlatform('engineDirectory', value === '' ? undefined : value) })),
        help ? react.createElement(HelpRow, { text: t.engineDirHelp }) : null,
        react.createElement("div", { style: ROW_STYLE },
            react.createElement("label", { style: LABEL_STYLE }, t.engineFork),
            react.createElement(TextInput, { value: typeof enginePlatform.engineFork === 'string' ? enginePlatform.engineFork : '', placeholder: t.forkPlaceholder, onChange: (value) => onPlatform('engineFork', value === '' ? undefined : value) })),
        help ? react.createElement(HelpRow, { text: t.engineForkHelp }) : null,
        buildMode === 'local' ? (react.createElement("div", null,
            react.createElement("div", { style: ROW_STYLE },
                react.createElement("label", { style: LABEL_STYLE }, t.buildCommands),
                react.createElement(TextInput, { value: typeof enginePlatform.buildCommands === 'string'
                        ? enginePlatform.buildCommands
                        : '', placeholder: engineEntry?.defaultBuildCommand !== undefined
                        ? engineEntry.defaultBuildCommand
                        : '', onChange: (value) => onPlatform('buildCommands', value === '' ? undefined : value) })),
            help ? react.createElement(HelpRow, { text: t.buildCommandsHelp }) : null)) : null,
        buildMode === 'docker' ? (react.createElement("div", null,
            react.createElement("div", { style: ROW_STYLE },
                react.createElement("label", { style: LABEL_STYLE }, t.dockerTag),
                react.createElement(TextInput, { value: typeof enginePlatform.dockerTag === 'string' ? enginePlatform.dockerTag : '', placeholder: engineEntry?.defaultDockerTag !== undefined ? engineEntry.defaultDockerTag : '', onChange: (value) => onPlatform('dockerTag', value === '' ? undefined : value) })),
            help ? react.createElement(HelpRow, { text: t.dockerTagHelp }) : null)) : null));
}
//# sourceMappingURL=EnginePlatformSection.js.map
