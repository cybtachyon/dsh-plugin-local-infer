/**
 * FormSections draws the server form model: each section's group header and
 * its fields, every field bound to the local draft (a typed keystroke shows
 * in the input immediately; the server value only surfaces after the
 * debounced re-price settles), with the engine's no-parameter fallback
 * line. Field is rendered as a JSX element, never a function call, so a
 * re-price that changes the field list cannot vary the enclosing tree's
 * hook count (the hook-order invariants 308/310).
 * @module dsh-plugin-local-infer/client/render/02-components/FormSections
 */
import { SECTION_STYLE } from "../00-global/tokens.js";
import { react } from "../react.js";
import { Field } from "./Field.js";
// The empty-form line: an engine whose spec declares no parameters.
const NO_PARAMETERS_STYLE = { fontSize: 12, opacity: 0.7 };
/**
 * FormSections renders the form model's sections, or the no-parameters
 * line when the engine declares none.
 */
export function FormSections(props) {
    const { formModel, currentDraft, onValue, inlineWarnings, help, t } = props;
    const hasFields = formModel.sections.some((section) => section.fields.length > 0);
    if (!hasFields) {
        return react.createElement("div", { style: NO_PARAMETERS_STYLE }, t.noParameters);
    }
    return (react.createElement(react.Fragment, null, formModel.sections.map((section) => (react.createElement("div", { key: section.group },
        react.createElement("div", { style: SECTION_STYLE }, section.group),
        section.fields.map((field) => {
            // The field value binds to the local draft, not the server
            // render model, so a typed keystroke shows in the input
            // immediately. The server model (field.value) resolves the spec
            // default and only surfaces after the debounced re-price
            // settles. A key the user has not edited is absent from the
            // draft, so it falls back to the model.
            const draftValue = currentDraft.config[field.key];
            const effectiveField = draftValue !== undefined
                ? { ...field, value: draftValue }
                : field;
            return (react.createElement("div", { key: field.key },
                react.createElement(Field, { field: effectiveField, onValue: onValue, inlineWarnings: inlineWarnings[field.key] ?? [], help: help, t: t })));
        }))))));
}
//# sourceMappingURL=FormSections.js.map
