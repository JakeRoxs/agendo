---
status: completed
priority: p3
issue_id: "sq-024"
tags: [code-scanning, sonarqube]
dependencies: []
scan_identity: 264510cab917e42cd934a776fcb8c78a61a3e2770634f373ca45b6f1c7e67004
scan_source: sonarqube
scan_scope: "sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351"
scan_grouping: file
scan_target: "src/todos/todoModel.ts"
scan_refreshed_at: "2026-12-31T00:30:12.219Z"
scan_analysis_branch: "main"
scan_analyzed_at: "2026-12-31T00:19:56.000Z"
scan_review_required: false
---

# src/todos/todoModel.ts

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-31T00:30:12.219Z

**Branch:** main

**Latest analysis reported by SonarQube:** 2026-12-31T00:19:56.000Z

0 reported; 1 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### File: src/todos/todoModel.ts | Line: not reported

**Rule:** typescript:S7763

**Problem:** Use \`export…from\` to re-export \`buildFileName\`.

**Severity:** MINOR

**Observation:** Cleared because it was absent from the latest successful result.

[View finding ac02220e-ca98-4167-a972-6a550162d51f](sonarqube-issue://open?key=ac02220e-ca98-4167-a972-6a550162d51f&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

### Rule: Re-exports should use "export...from" syntax

**Rule ID:** typescript:S7763

#### Why is this an issue?

When re-exporting named or namespace bindings from a module, using separate import and export statements creates unnecessary verbosity and intermediate variables.

The pattern of importing something just to export it again is common when creating barrel exports or module facades. However, JavaScript provides the `export…​from` syntax specifically for this use case.

Using `import` followed by `export` for re-exports has several drawbacks:

*   It creates unnecessary intermediate variables that serve no purpose
*   It makes the code more verbose and harder to read
*   It requires two statements where one would suffice
*   It can confuse readers about whether the imported values are used locally

The `export…​from` syntax is more explicit about the intent to re-export and eliminates the intermediate step entirely.

##### What is the potential impact?

This issue affects code readability and maintainability. While it doesn’t cause runtime problems, it makes the codebase more verbose and potentially confusing for developers who need to understand the module’s exports.

##### How to fix?

Replace the import and export statements with a single `export…​from` statement. Use `export { …​ } from` for named re-exports and `export * as …​ from` for namespace re-exports. Preserve any aliases in the export clause.

##### Non-compliant code examples

```
import { named } from './foo.js';
export { named }; // Noncompliant
```

```
import * as ns from './foo.js';
export { ns }; // Noncompliant
```

##### Compliant code examples

```
export { named } from './foo.js';
```

```
export * as ns from './foo.js';
```

##### Exceptions

No issue will be raised when re-exporting a default import. This includes cases where the imported default is re-exported under a named alias.

```
import logger from './logger.js';
export { logger as appLogger };
```

No issue will be raised when named or namespace imports are also used locally in the same module. Replacing the import with an `export…​from` statement would remove the local binding needed by that local usage.

```
import { foo } from './foo.js';
export const values = [foo];
export { foo };
```

##### Documentation

*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [prefer-export-from](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/prefer-export-from.md)
*   MDN - export statement - [Comprehensive documentation on JavaScript export statements including export…​from syntax](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/export)
*   MDN - import statement - [Documentation on JavaScript import statements and module imports](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/import)

#### Overview

This rule raises an issue when code imports named or namespace bindings from a module and then immediately re-exports them, possibly under a different name, without using them elsewhere.

<!-- agendo:scan-snapshot
{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"src/todos/todoModel.ts","version":1,"retrievedAt":"2026-12-31T00:30:12.219Z","analysisBranch":"main","analyzedAt":"2026-12-31T00:19:56.000Z","findings":[{"id":"ac02220e-ca98-4167-a972-6a550162d51f","rule":"typescript:S7763","severity":"MINOR","message":"Use `export…from` to re-export `buildFileName`.","path":"src/todos/todoModel.ts","returned":false}],"rules":[{"id":"typescript:S7763","title":"Re-exports should use \"export...from\" syntax","description":"#### Why is this an issue?\n\nWhen re-exporting named or namespace bindings from a module, using separate import and export statements creates unnecessary verbosity and intermediate variables.\n\nThe pattern of importing something just to export it again is common when creating barrel exports or module facades. However, JavaScript provides the `export…​from` syntax specifically for this use case.\n\nUsing `import` followed by `export` for re-exports has several drawbacks:\n\n*   It creates unnecessary intermediate variables that serve no purpose\n*   It makes the code more verbose and harder to read\n*   It requires two statements where one would suffice\n*   It can confuse readers about whether the imported values are used locally\n\nThe `export…​from` syntax is more explicit about the intent to re-export and eliminates the intermediate step entirely.\n\n##### What is the potential impact?\n\nThis issue affects code readability and maintainability. While it doesn’t cause runtime problems, it makes the codebase more verbose and potentially confusing for developers who need to understand the module’s exports.\n\n##### How to fix?\n\nReplace the import and export statements with a single `export…​from` statement. Use `export { …​ } from` for named re-exports and `export * as …​ from` for namespace re-exports. Preserve any aliases in the export clause.\n\n##### Non-compliant code examples\n\n```\nimport { named } from './foo.js';\nexport { named }; // Noncompliant\n```\n\n```\nimport * as ns from './foo.js';\nexport { ns }; // Noncompliant\n```\n\n##### Compliant code examples\n\n```\nexport { named } from './foo.js';\n```\n\n```\nexport * as ns from './foo.js';\n```\n\n##### Exceptions\n\nNo issue will be raised when re-exporting a default import. This includes cases where the imported default is re-exported under a named alias.\n\n```\nimport logger from './logger.js';\nexport { logger as appLogger };\n```\n\nNo issue will be raised when named or namespace imports are also used locally in the same module. Replacing the import with an `export…​from` statement would remove the local binding needed by that local usage.\n\n```\nimport { foo } from './foo.js';\nexport const values = [foo];\nexport { foo };\n```\n\n##### Documentation\n\n*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [prefer-export-from](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/prefer-export-from.md)\n*   MDN - export statement - [Comprehensive documentation on JavaScript export statements including export…​from syntax](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/export)\n*   MDN - import statement - [Documentation on JavaScript import statements and module imports](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/import)\n\n#### Overview\n\nThis rule raises an issue when code imports named or namespace bindings from a module and then immediately re-exports them, possibly under a different name, without using them elsewhere."}],"clearedIds":["ac02220e-ca98-4167-a972-6a550162d51f"]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"default","branch":null,"snapshot":{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"src/todos/todoModel.ts","version":1,"retrievedAt":"2026-12-31T00:30:12.219Z","analysisBranch":"main","analyzedAt":"2026-12-31T00:19:56.000Z","findings":[{"id":"ac02220e-ca98-4167-a972-6a550162d51f","rule":"typescript:S7763","severity":"MINOR","message":"Use `export…from` to re-export `buildFileName`.","path":"src/todos/todoModel.ts","returned":false}],"rules":[{"id":"typescript:S7763","title":"Re-exports should use \"export...from\" syntax","description":"#### Why is this an issue?\n\nWhen re-exporting named or namespace bindings from a module, using separate import and export statements creates unnecessary verbosity and intermediate variables.\n\nThe pattern of importing something just to export it again is common when creating barrel exports or module facades. However, JavaScript provides the `export…​from` syntax specifically for this use case.\n\nUsing `import` followed by `export` for re-exports has several drawbacks:\n\n*   It creates unnecessary intermediate variables that serve no purpose\n*   It makes the code more verbose and harder to read\n*   It requires two statements where one would suffice\n*   It can confuse readers about whether the imported values are used locally\n\nThe `export…​from` syntax is more explicit about the intent to re-export and eliminates the intermediate step entirely.\n\n##### What is the potential impact?\n\nThis issue affects code readability and maintainability. While it doesn’t cause runtime problems, it makes the codebase more verbose and potentially confusing for developers who need to understand the module’s exports.\n\n##### How to fix?\n\nReplace the import and export statements with a single `export…​from` statement. Use `export { …​ } from` for named re-exports and `export * as …​ from` for namespace re-exports. Preserve any aliases in the export clause.\n\n##### Non-compliant code examples\n\n```\nimport { named } from './foo.js';\nexport { named }; // Noncompliant\n```\n\n```\nimport * as ns from './foo.js';\nexport { ns }; // Noncompliant\n```\n\n##### Compliant code examples\n\n```\nexport { named } from './foo.js';\n```\n\n```\nexport * as ns from './foo.js';\n```\n\n##### Exceptions\n\nNo issue will be raised when re-exporting a default import. This includes cases where the imported default is re-exported under a named alias.\n\n```\nimport logger from './logger.js';\nexport { logger as appLogger };\n```\n\nNo issue will be raised when named or namespace imports are also used locally in the same module. Replacing the import with an `export…​from` statement would remove the local binding needed by that local usage.\n\n```\nimport { foo } from './foo.js';\nexport const values = [foo];\nexport { foo };\n```\n\n##### Documentation\n\n*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [prefer-export-from](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/prefer-export-from.md)\n*   MDN - export statement - [Comprehensive documentation on JavaScript export statements including export…​from syntax](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/export)\n*   MDN - import statement - [Documentation on JavaScript import statements and module imports](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/import)\n\n#### Overview\n\nThis rule raises an issue when code imports named or namespace bindings from a module and then immediately re-exports them, possibly under a different name, without using them elsewhere."}],"clearedIds":["ac02220e-ca98-4167-a972-6a550162d51f"]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [x] [ac02220e-ca98-4167-a972-6a550162d51f] `typescript:S7763` — Use \`export…from\` to re-export \`buildFileName\`. (src/todos/todoModel.ts) (not returned)

### End Findings

- [x] **Next:** Run a fresh full SonarQube scan to confirm S7763 clearance; direct re-export syntax is local evidence only.




- [x] Review each finding and document its local disposition
- [x] Verify changes with local tests
- [x] Scan findings are resolved and cleared by the latest scanner results


## Work Log

### 2026-12-31T00:30:12.219Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 1 cleared (not returned).

### 2026-12-14T04:30:37.408Z - Scanner import

Scanner findings: 1 resolved, 0 open, 0 unknown.

### 2026-12-14T03:30:20.180Z - Scanner import

Scanner findings: 1 resolved, 0 open, 0 unknown.

### 2026-12-14T02:15:57.324Z - Scanner import

Scanner findings: 1 resolved, 0 open, 0 unknown.

### 2026-12-14T02:12:35.699Z - Scanner import

Scanner findings: 1 resolved, 0 open, 0 unknown.

### 2026-12-09T06:45:16.417Z - Scanner import

Scanner findings: 1 resolved, 0 open, 0 unknown.

- 2026-11-26: Classified S7763 as already fixed in current source. Imported results are historical; no fresh scan was performed, so todo remains open pending confirmation.
- Validation: `npm test -- --grep "root registry"` passed (563 passing); `npm run compile` passed; `git diff --check` passed.


## Resume Context

### Previous context

**Current state:** `buildFileName` is already directly re-exported; no further local code work identified.
**Next step:** Run a fresh full SonarQube scan and verify S7763 clearance; do not complete before scan confirmation.

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-31T00:30:12.219Z. Scanner findings: 0 resolved, 0 open, 0 unknown, 1 cleared (not returned).
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->

