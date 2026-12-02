/**
 * The file plumbing the Orchestrator package's two plugin-owned JSON stores
 * share: the ~/.dsh/local-infer path join, the sanitize-on-read file (a
 * missing, empty, or by-hand-broken file reaches the caller's sanitizer as
 * `undefined` instead of throwing), the write that creates the parent
 * directory, and the null-until-first-read holder each store keeps in memory.
 * Only the mechanics live here. The type checks that decide what a field means
 * stay with their domains: readOrchestratorConfig's sanitizer in ./config.js
 * and readOrchestratorSessionModes' in ./session-mode.js. The ui package keeps
 * its own copy of the same discipline in packages/ui/src/config.ts: this
 * component ships disabled and stays loadable headless, so it depends on no
 * sibling package and the shape is duplicated across packages on purpose, with
 * the two copies changed together by hand.
 * @module dsh-plugin-local-infer/orchestrator/file-store
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
/**
 * localInferFile names one file under ~/.dsh/local-infer, the shared plugin
 * dir, so everything the plugin persists sits in one place. The call reads
 * homedir() each time rather than capturing it at module load, so a spec can
 * point HOME at a scratch dir after the import has already run.
 */
export function localInferFile(fileName) {
    return join(homedir(), '.dsh', 'local-infer', fileName);
}
/**
 * jsonRecord narrows a parsed JSON root to a key/value object and answers an
 * empty object for `undefined` (a missing or unparsable file), null, an array,
 * or a scalar, so a sanitizer reads field by field without re-checking the
 * root each time.
 */
export function jsonRecord(json) {
    return typeof json === 'object' && json !== null && !Array.isArray(json)
        ? json
        : {};
}
/**
 * defineJsonFile builds the read/write mechanics of one store file: the exists
 * check, JSON.parse, the caller's sanitize on the way in, mkdir -p and
 * JSON.stringify on the way out. A sanitizer sees `undefined` for a missing
 * file and for text that does not parse, so both paths land on its defaults,
 * and a sanitizer that throws on a hostile root is caught the same way.
 */
export function defineJsonFile(options) {
    return {
        read: () => {
            const path = options.path();
            if (!existsSync(path)) {
                return options.sanitize(undefined);
            }
            try {
                return options.sanitize(JSON.parse(readFileSync(path, 'utf8')));
            }
            catch {
                return options.sanitize(undefined);
            }
        },
        write: (value) => {
            const path = options.path();
            mkdirSync(dirname(path), { recursive: true });
            writeFileSync(path, JSON.stringify(value, null, 2));
        },
    };
}
/**
 * defineHolder builds the null-until-first-read holder both stores use: the
 * first get pays one read and every later get, prompt assembly, and route
 * answer reads the same object, so a by-hand file edit shows up after the next
 * write or a host restart, never as two disagreeing answers. A setter calls
 * refresh after its write so the holder equals what any later read answers,
 * including a value the sanitizer rewrote.
 */
export function defineHolder(compute) {
    let value = null;
    return {
        get: () => {
            if (value === null) {
                value = compute();
            }
            return value;
        },
        refresh: () => {
            value = compute();
        },
    };
}
//# sourceMappingURL=file-store.js.map
