// @ts-check

import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

/**
 * Local rule: a `description` string that opens is-style ("is the KV data
 * type", "It is ...", "This is ...") describes what a thing is, not what it
 * does. The ParameterSpec descriptions the plan requires are behavior-first,
 * so the rule reports them and names the fix.
 */
const localInfer = {
    rules: {
        'behavior-first-description': {
            meta: {
                type: 'problem',
                docs: {
                    description:
                        'description strings must be behavior-first, not is-style',
                },
                messages: {
                    isStyle:
                        '"{{text}}" is an is-style description. Describe what the parameter does, not what it is.',
                },
                schema: [],
            },
            create(context) {
                return {
                    Property(node) {
                        const key = node.key;
                        const keyName =
                            key.type === 'Identifier'
                                ? key.name
                                : key.type === 'Literal'
                                  ? String(key.value)
                                  : null;
                        if (keyName !== 'description') {
                            return;
                        }
                        const value = node.value;
                        if (value.type !== 'Literal' || typeof value.value !== 'string') {
                            return;
                        }
                        // is-style openers: the copula leads, so the sentence
                        // names a thing instead of an effect.
                        if (/^\s*(is|it is|this is|are|was|were)\s/i.test(value.value)) {
                            context.report({
                                node: value,
                                messageId: 'isStyle',
                                data: { text: value.value },
                            });
                        }
                    },
                };
            },
        },
    },
};

export default defineConfig([
    {
        // The packages' lib/ trees are committed tsc output so a git install
        // ships the entry points, but they are emit, not source: lint the
        // source, not the build. dsh/client.js is the same kind of emit:
        // scripts/build-client.mjs generates it from packages/client/src, so
        // lint the source tree, not the artifact. .typecheck-tests/ is the
        // declaration output of the tests typecheck projects
        // (packages/*/tsconfig.tests.json), emit of emit.
        ignores: ['packages/*/lib/**', 'dsh/client.js', '.typecheck-tests/**'],
    },
    {
        files: ['**/*.{js,ts}'],
        extends: [js.configs.recommended, tseslint.configs.recommended],
        plugins: { 'local-infer': localInfer },
        rules: {
            // Stub parameters in the scaffold are intentionally unused; the
            // leading underscore marks a placeholder a later phase fills in.
            '@typescript-eslint/no-unused-vars': [
                'error',
                { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
            ],
            'local-infer/behavior-first-description': 'error',
            // Every file ends with a newline. This front-loads the same check
            // the end-of-file-fixer pre-commit hook applies, so `pnpm lint`
            // reports a missing final newline before the commit barrier does.
            'eol-last': ['error', 'always'],
        },
    },
    {
        // The client package is the only React surface in the repo (the
        // lazy-CJS card source and its tests). The two core hooks rules gate
        // the use* bindings; the compiler-era rules from the recommended
        // preset stay off: the card targets React 18 without the compiler.
        //
        // Known gap: the card reaches the hooks through the lowercase `react`
        // shim (render/react.ts), and both rules only recognize a `use*`
        // identifier or a PascalCase namespace (React.use*). So `react.useX`
        // calls are not analyzed here. The rules still catch a direct
        // `import { useX } from 'react'` and a `React.useX` call.
        files: ['packages/client/**/*.{ts,tsx}'],
        // The **/*.{js,ts} block above sets the parser only for its own
        // glob, so the .tsx files need it here.
        languageOptions: { parser: tseslint.parser },
        plugins: { 'react-hooks': reactHooks },
        rules: {
            'react-hooks/rules-of-hooks': 'error',
            'react-hooks/exhaustive-deps': 'warn',
        },
    },
]);
