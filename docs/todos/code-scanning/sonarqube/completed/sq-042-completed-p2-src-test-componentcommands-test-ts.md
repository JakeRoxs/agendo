---
status: completed
priority: p2
issue_id: "sq-042"
tags: [code-scanning, sonarqube]
dependencies: []
scan_identity: 478b762292f6bfb3db3e51246613cdc123fe29e7a007be6ac907b82663e6f294
scan_source: sonarqube
scan_scope: "sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351"
scan_grouping: file
scan_target: "src/test/componentCommands.test.ts"
scan_refreshed_at: "2026-12-31T01:18:24.681Z"
scan_analysis_branch: "main"
scan_analyzed_at: "2026-12-31T01:16:08.000Z"
scan_review_required: false
---

# src/test/componentCommands.test.ts

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-31T01:18:24.681Z

**Branch:** main

**Latest analysis reported by SonarQube:** 2026-12-31T01:16:08.000Z

1 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### File: src/test/componentCommands.test.ts | Line: not reported

**Rule:** typescript:S8968

**Problem:** Call \`this.skip()\` instead of returning early.

**Severity:** MAJOR

[View finding 67795f3b-94e5-465e-8755-58d5d3cbc999](sonarqube-issue://open?key=67795f3b-94e5-465e-8755-58d5d3cbc999&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

### Rule: Tests should be skipped explicitly

**Rule ID:** typescript:S8968

#### How to fix it

Call `this.skip()` instead of returning early. Because `this.skip()` relies on the Mocha test context, the test callback must be declared with the `function` keyword instead of an arrow function.

##### Noncompliant code example

```
it('reorders columns', function () {
  if (readOnlyMode) {
    return; // Noncompliant
  }
  db.reorderColumns();
  expect(db.columns).toEqual(['a', 'b']);
});
```

##### Compliant solution

```
it('reorders columns', function () {
  if (readOnlyMode) {
    this.skip();
  }
  db.reorderColumns();
  expect(db.columns).toEqual(['a', 'b']);
});
```

#### How to fix it

Bun’s test runner has no way to skip a test from inside a running test. Move the condition to the test declaration instead of returning early. This is only possible when the condition does not depend on state that is only available once the test callback starts running; when it does, no framework mechanism can satisfy this fix, and this is an accepted limitation for Bun.

##### Noncompliant code example

```
import { test, expect } from 'bun:test';

test('reorders columns', () => {
  if (readOnlyMode) {
    return; // Noncompliant
  }
  db.reorderColumns();
  expect(db.columns).toEqual(['a', 'b']);
});
```

##### Compliant solution

```
import { test, expect } from 'bun:test';

test.skipIf(readOnlyMode)('reorders columns', () => {
  db.reorderColumns();
  expect(db.columns).toEqual(['a', 'b']);
});
```

#### How to fix it

Call `test.skip()` with the condition and, optionally, a reason, instead of returning early.

##### Noncompliant code example

```
import { test, expect } from '@playwright/test';

test('reorders columns', async ({ page }) => {
  if (readOnlyMode) {
    return; // Noncompliant
  }
  await page.click('#reorder');
  await expect(page.locator('.column')).toHaveText(['a', 'b']);
});
```

##### Compliant solution

```
import { test, expect } from '@playwright/test';

test('reorders columns', async ({ page }) => {
  test.skip(readOnlyMode, 'Reordering is disabled in read-only mode');
  await page.click('#reorder');
  await expect(page.locator('.column')).toHaveText(['a', 'b']);
});
```

#### Overview

This rule raises an issue when a test callback contains a conditional `return` used to bail out of the test instead of calling the test framework’s explicit skip mechanism.

#### References

##### Documentation

*   Mocha Documentation - [Inclusive Tests](https://mochajs.org/declaring/inclusive-tests/)
*   Vitest Documentation - [Test Context](https://vitest.dev/guide/test-context)
*   Vitest Documentation - [test.skipIf](https://vitest.dev/api/test.html#test-skipif)
*   Playwright Documentation - [Conditionally skip a test](https://playwright.dev/docs/test-annotations#conditionally-skip-a-test)
*   Node.js Documentation - [context.skip(\[message](https://nodejs.org/api/test.html#contextskipmessage))\]
*   Bun Documentation - [Test.skipIf](https://bun.com/reference/bun/test/Test/skipIf)

#### How to fix it

Call `skip()` on the test context before returning.

##### Noncompliant code example

```
import test from 'node:test';
import assert from 'node:assert/strict';

test('reorders columns', t => {
  if (readOnlyMode) {
    return; // Noncompliant
  }
  db.reorderColumns();
  assert.deepEqual(db.columns, ['a', 'b']);
});
```

##### Compliant solution

```
import test from 'node:test';
import assert from 'node:assert/strict';

test('reorders columns', t => {
  if (readOnlyMode) {
    t.skip('Reordering is disabled in read-only mode');
    return;
  }
  db.reorderColumns();
  assert.deepEqual(db.columns, ['a', 'b']);
});
```

When the condition is already known before the test runs, prefer the more declarative `test('reorders columns', { skip: readOnlyMode }, t ⇒ { /* …​ */ })`.

#### How to fix it

Call `skip()` on the test context instead of returning early. The test callback receives the context as its first argument.

##### Noncompliant code example

```
import { it, expect } from 'vitest';

it('reorders columns', async () => {
  if (readOnlyMode) {
    return; // Noncompliant
  }
  await db.reorderColumns();
  expect(db.columns).toEqual(['a', 'b']);
});
```

##### Compliant solution

```
import { it, expect } from 'vitest';

it('reorders columns', async ({ skip }) => {
  if (readOnlyMode) {
    skip();
  }
  await db.reorderColumns();
  expect(db.columns).toEqual(['a', 'b']);
});
```

When the condition is already known before the test runs, prefer the more declarative `it.skipIf(readOnlyMode)('reorders columns', async () ⇒ { /* …​ */ })`.

#### Why is this an issue?

Test frameworks provide a way to mark a test as skipped when one of its prerequisites is not met, for example when an external resource is unavailable or a feature is disabled in the current environment.

Some tests use a plain `return` statement instead, to leave the test early before running any assertion:

```
it('reorders columns', async () => {
  if (readOnlyMode) {
    return; // Noncompliant: the test is reported as passing, even though nothing was verified
  }
  await db.reorderColumns();
  expect(db.columns).toEqual(['a', 'b']);
});
```

This looks harmless, but every one of the frameworks covered by this rule reports such a test as **passed**, not skipped, because it completed without an unhandled error or a failed assertion. The test report gives no indication that the assertions never ran, which hides the fact that this part of the code is not actually being verified.

This rule raises an issue when a test callback’s body’s very first statement is a conditional `return` with no value (an `if` with no `else`, whose branch only exits the function) that is followed by more code. A guard preceded by other statements is not flagged. It does not raise when the `return` is the only statement reached in that path, since in that case nothing is being skipped over, nor when the `return` carries a value, since a test callback returning a value or a promise is typically an unrelated, legitimate pattern.

An unconditional `return` followed by other statements is dead code and is already covered by [S1763](/coding_rules#rule_key=javascript%3AS1763) - All code should be reachable.

This rule covers Mocha, Vitest, Playwright, node:test, and Bun. AVA and QUnit files are detected and excluded from raising: both already fail a test by default when it completes without running an assertion, so the misleading "passed" outcome this rule targets does not occur there. Jest and Jasmine files are detected and excluded from raising too: unlike Bun, Jest has neither an in-body skip call nor a declarative `skipIf`\-style alternative, so there is no fix to suggest; Jasmine is not covered by this version of the rule even though it has its own in-body skip mechanism (`pending()`).

<!-- agendo:scan-snapshot
{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"src/test/componentCommands.test.ts","version":1,"retrievedAt":"2026-12-31T01:18:24.681Z","analysisBranch":"main","analyzedAt":"2026-12-31T01:16:08.000Z","findings":[{"id":"67795f3b-94e5-465e-8755-58d5d3cbc999","rule":"typescript:S8968","severity":"MAJOR","message":"Call `this.skip()` instead of returning early.","path":"src/test/componentCommands.test.ts","resolved":true,"returned":true}],"rules":[{"id":"typescript:S8968","title":"Tests should be skipped explicitly","description":"#### How to fix it\n\nCall `this.skip()` instead of returning early. Because `this.skip()` relies on the Mocha test context, the test callback must be declared with the `function` keyword instead of an arrow function.\n\n##### Noncompliant code example\n\n```\nit('reorders columns', function () {\n  if (readOnlyMode) {\n    return; // Noncompliant\n  }\n  db.reorderColumns();\n  expect(db.columns).toEqual(['a', 'b']);\n});\n```\n\n##### Compliant solution\n\n```\nit('reorders columns', function () {\n  if (readOnlyMode) {\n    this.skip();\n  }\n  db.reorderColumns();\n  expect(db.columns).toEqual(['a', 'b']);\n});\n```\n\n#### How to fix it\n\nBun’s test runner has no way to skip a test from inside a running test. Move the condition to the test declaration instead of returning early. This is only possible when the condition does not depend on state that is only available once the test callback starts running; when it does, no framework mechanism can satisfy this fix, and this is an accepted limitation for Bun.\n\n##### Noncompliant code example\n\n```\nimport { test, expect } from 'bun:test';\n\ntest('reorders columns', () => {\n  if (readOnlyMode) {\n    return; // Noncompliant\n  }\n  db.reorderColumns();\n  expect(db.columns).toEqual(['a', 'b']);\n});\n```\n\n##### Compliant solution\n\n```\nimport { test, expect } from 'bun:test';\n\ntest.skipIf(readOnlyMode)('reorders columns', () => {\n  db.reorderColumns();\n  expect(db.columns).toEqual(['a', 'b']);\n});\n```\n\n#### How to fix it\n\nCall `test.skip()` with the condition and, optionally, a reason, instead of returning early.\n\n##### Noncompliant code example\n\n```\nimport { test, expect } from '@playwright/test';\n\ntest('reorders columns', async ({ page }) => {\n  if (readOnlyMode) {\n    return; // Noncompliant\n  }\n  await page.click('#reorder');\n  await expect(page.locator('.column')).toHaveText(['a', 'b']);\n});\n```\n\n##### Compliant solution\n\n```\nimport { test, expect } from '@playwright/test';\n\ntest('reorders columns', async ({ page }) => {\n  test.skip(readOnlyMode, 'Reordering is disabled in read-only mode');\n  await page.click('#reorder');\n  await expect(page.locator('.column')).toHaveText(['a', 'b']);\n});\n```\n\n#### Overview\n\nThis rule raises an issue when a test callback contains a conditional `return` used to bail out of the test instead of calling the test framework’s explicit skip mechanism.\n\n#### References\n\n##### Documentation\n\n*   Mocha Documentation - [Inclusive Tests](https://mochajs.org/declaring/inclusive-tests/)\n*   Vitest Documentation - [Test Context](https://vitest.dev/guide/test-context)\n*   Vitest Documentation - [test.skipIf](https://vitest.dev/api/test.html#test-skipif)\n*   Playwright Documentation - [Conditionally skip a test](https://playwright.dev/docs/test-annotations#conditionally-skip-a-test)\n*   Node.js Documentation - [context.skip(\\[message](https://nodejs.org/api/test.html#contextskipmessage))\\]\n*   Bun Documentation - [Test.skipIf](https://bun.com/reference/bun/test/Test/skipIf)\n\n#### How to fix it\n\nCall `skip()` on the test context before returning.\n\n##### Noncompliant code example\n\n```\nimport test from 'node:test';\nimport assert from 'node:assert/strict';\n\ntest('reorders columns', t => {\n  if (readOnlyMode) {\n    return; // Noncompliant\n  }\n  db.reorderColumns();\n  assert.deepEqual(db.columns, ['a', 'b']);\n});\n```\n\n##### Compliant solution\n\n```\nimport test from 'node:test';\nimport assert from 'node:assert/strict';\n\ntest('reorders columns', t => {\n  if (readOnlyMode) {\n    t.skip('Reordering is disabled in read-only mode');\n    return;\n  }\n  db.reorderColumns();\n  assert.deepEqual(db.columns, ['a', 'b']);\n});\n```\n\nWhen the condition is already known before the test runs, prefer the more declarative `test('reorders columns', { skip: readOnlyMode }, t ⇒ { /* …​ */ })`.\n\n#### How to fix it\n\nCall `skip()` on the test context instead of returning early. The test callback receives the context as its first argument.\n\n##### Noncompliant code example\n\n```\nimport { it, expect } from 'vitest';\n\nit('reorders columns', async () => {\n  if (readOnlyMode) {\n    return; // Noncompliant\n  }\n  await db.reorderColumns();\n  expect(db.columns).toEqual(['a', 'b']);\n});\n```\n\n##### Compliant solution\n\n```\nimport { it, expect } from 'vitest';\n\nit('reorders columns', async ({ skip }) => {\n  if (readOnlyMode) {\n    skip();\n  }\n  await db.reorderColumns();\n  expect(db.columns).toEqual(['a', 'b']);\n});\n```\n\nWhen the condition is already known before the test runs, prefer the more declarative `it.skipIf(readOnlyMode)('reorders columns', async () ⇒ { /* …​ */ })`.\n\n#### Why is this an issue?\n\nTest frameworks provide a way to mark a test as skipped when one of its prerequisites is not met, for example when an external resource is unavailable or a feature is disabled in the current environment.\n\nSome tests use a plain `return` statement instead, to leave the test early before running any assertion:\n\n```\nit('reorders columns', async () => {\n  if (readOnlyMode) {\n    return; // Noncompliant: the test is reported as passing, even though nothing was verified\n  }\n  await db.reorderColumns();\n  expect(db.columns).toEqual(['a', 'b']);\n});\n```\n\nThis looks harmless, but every one of the frameworks covered by this rule reports such a test as **passed**, not skipped, because it completed without an unhandled error or a failed assertion. The test report gives no indication that the assertions never ran, which hides the fact that this part of the code is not actually being verified.\n\nThis rule raises an issue when a test callback’s body’s very first statement is a conditional `return` with no value (an `if` with no `else`, whose branch only exits the function) that is followed by more code. A guard preceded by other statements is not flagged. It does not raise when the `return` is the only statement reached in that path, since in that case nothing is being skipped over, nor when the `return` carries a value, since a test callback returning a value or a promise is typically an unrelated, legitimate pattern.\n\nAn unconditional `return` followed by other statements is dead code and is already covered by [S1763](/coding_rules#rule_key=javascript%3AS1763) - All code should be reachable.\n\nThis rule covers Mocha, Vitest, Playwright, node:test, and Bun. AVA and QUnit files are detected and excluded from raising: both already fail a test by default when it completes without running an assertion, so the misleading \"passed\" outcome this rule targets does not occur there. Jest and Jasmine files are detected and excluded from raising too: unlike Bun, Jest has neither an in-body skip call nor a declarative `skipIf`\\-style alternative, so there is no fix to suggest; Jasmine is not covered by this version of the rule even though it has its own in-body skip mechanism (`pending()`)."}]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"default","branch":null,"snapshot":{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"src/test/componentCommands.test.ts","version":1,"retrievedAt":"2026-12-31T01:18:24.681Z","analysisBranch":"main","analyzedAt":"2026-12-31T01:16:08.000Z","findings":[{"id":"67795f3b-94e5-465e-8755-58d5d3cbc999","rule":"typescript:S8968","severity":"MAJOR","message":"Call `this.skip()` instead of returning early.","path":"src/test/componentCommands.test.ts","resolved":true,"returned":true}],"rules":[{"id":"typescript:S8968","title":"Tests should be skipped explicitly","description":"#### How to fix it\n\nCall `this.skip()` instead of returning early. Because `this.skip()` relies on the Mocha test context, the test callback must be declared with the `function` keyword instead of an arrow function.\n\n##### Noncompliant code example\n\n```\nit('reorders columns', function () {\n  if (readOnlyMode) {\n    return; // Noncompliant\n  }\n  db.reorderColumns();\n  expect(db.columns).toEqual(['a', 'b']);\n});\n```\n\n##### Compliant solution\n\n```\nit('reorders columns', function () {\n  if (readOnlyMode) {\n    this.skip();\n  }\n  db.reorderColumns();\n  expect(db.columns).toEqual(['a', 'b']);\n});\n```\n\n#### How to fix it\n\nBun’s test runner has no way to skip a test from inside a running test. Move the condition to the test declaration instead of returning early. This is only possible when the condition does not depend on state that is only available once the test callback starts running; when it does, no framework mechanism can satisfy this fix, and this is an accepted limitation for Bun.\n\n##### Noncompliant code example\n\n```\nimport { test, expect } from 'bun:test';\n\ntest('reorders columns', () =\u003e {\n  if (readOnlyMode) {\n    return; // Noncompliant\n  }\n  db.reorderColumns();\n  expect(db.columns).toEqual(['a', 'b']);\n});\n```\n\n##### Compliant solution\n\n```\nimport { test, expect } from 'bun:test';\n\ntest.skipIf(readOnlyMode)('reorders columns', () =\u003e {\n  db.reorderColumns();\n  expect(db.columns).toEqual(['a', 'b']);\n});\n```\n\n#### How to fix it\n\nCall `test.skip()` with the condition and, optionally, a reason, instead of returning early.\n\n##### Noncompliant code example\n\n```\nimport { test, expect } from '@playwright/test';\n\ntest('reorders columns', async ({ page }) =\u003e {\n  if (readOnlyMode) {\n    return; // Noncompliant\n  }\n  await page.click('#reorder');\n  await expect(page.locator('.column')).toHaveText(['a', 'b']);\n});\n```\n\n##### Compliant solution\n\n```\nimport { test, expect } from '@playwright/test';\n\ntest('reorders columns', async ({ page }) =\u003e {\n  test.skip(readOnlyMode, 'Reordering is disabled in read-only mode');\n  await page.click('#reorder');\n  await expect(page.locator('.column')).toHaveText(['a', 'b']);\n});\n```\n\n#### Overview\n\nThis rule raises an issue when a test callback contains a conditional `return` used to bail out of the test instead of calling the test framework’s explicit skip mechanism.\n\n#### References\n\n##### Documentation\n\n*   Mocha Documentation - [Inclusive Tests](https://mochajs.org/declaring/inclusive-tests/)\n*   Vitest Documentation - [Test Context](https://vitest.dev/guide/test-context)\n*   Vitest Documentation - [test.skipIf](https://vitest.dev/api/test.html#test-skipif)\n*   Playwright Documentation - [Conditionally skip a test](https://playwright.dev/docs/test-annotations#conditionally-skip-a-test)\n*   Node.js Documentation - [context.skip(\\[message](https://nodejs.org/api/test.html#contextskipmessage))\\]\n*   Bun Documentation - [Test.skipIf](https://bun.com/reference/bun/test/Test/skipIf)\n\n#### How to fix it\n\nCall `skip()` on the test context before returning.\n\n##### Noncompliant code example\n\n```\nimport test from 'node:test';\nimport assert from 'node:assert/strict';\n\ntest('reorders columns', t =\u003e {\n  if (readOnlyMode) {\n    return; // Noncompliant\n  }\n  db.reorderColumns();\n  assert.deepEqual(db.columns, ['a', 'b']);\n});\n```\n\n##### Compliant solution\n\n```\nimport test from 'node:test';\nimport assert from 'node:assert/strict';\n\ntest('reorders columns', t =\u003e {\n  if (readOnlyMode) {\n    t.skip('Reordering is disabled in read-only mode');\n    return;\n  }\n  db.reorderColumns();\n  assert.deepEqual(db.columns, ['a', 'b']);\n});\n```\n\nWhen the condition is already known before the test runs, prefer the more declarative `test('reorders columns', { skip: readOnlyMode }, t ⇒ { /* …​ */ })`.\n\n#### How to fix it\n\nCall `skip()` on the test context instead of returning early. The test callback receives the context as its first argument.\n\n##### Noncompliant code example\n\n```\nimport { it, expect } from 'vitest';\n\nit('reorders columns', async () =\u003e {\n  if (readOnlyMode) {\n    return; // Noncompliant\n  }\n  await db.reorderColumns();\n  expect(db.columns).toEqual(['a', 'b']);\n});\n```\n\n##### Compliant solution\n\n```\nimport { it, expect } from 'vitest';\n\nit('reorders columns', async ({ skip }) =\u003e {\n  if (readOnlyMode) {\n    skip();\n  }\n  await db.reorderColumns();\n  expect(db.columns).toEqual(['a', 'b']);\n});\n```\n\nWhen the condition is already known before the test runs, prefer the more declarative `it.skipIf(readOnlyMode)('reorders columns', async () ⇒ { /* …​ */ })`.\n\n#### Why is this an issue?\n\nTest frameworks provide a way to mark a test as skipped when one of its prerequisites is not met, for example when an external resource is unavailable or a feature is disabled in the current environment.\n\nSome tests use a plain `return` statement instead, to leave the test early before running any assertion:\n\n```\nit('reorders columns', async () =\u003e {\n  if (readOnlyMode) {\n    return; // Noncompliant: the test is reported as passing, even though nothing was verified\n  }\n  await db.reorderColumns();\n  expect(db.columns).toEqual(['a', 'b']);\n});\n```\n\nThis looks harmless, but every one of the frameworks covered by this rule reports such a test as **passed**, not skipped, because it completed without an unhandled error or a failed assertion. The test report gives no indication that the assertions never ran, which hides the fact that this part of the code is not actually being verified.\n\nThis rule raises an issue when a test callback’s body’s very first statement is a conditional `return` with no value (an `if` with no `else`, whose branch only exits the function) that is followed by more code. A guard preceded by other statements is not flagged. It does not raise when the `return` is the only statement reached in that path, since in that case nothing is being skipped over, nor when the `return` carries a value, since a test callback returning a value or a promise is typically an unrelated, legitimate pattern.\n\nAn unconditional `return` followed by other statements is dead code and is already covered by [S1763](/coding_rules#rule_key=javascript%3AS1763) - All code should be reachable.\n\nThis rule covers Mocha, Vitest, Playwright, node:test, and Bun. AVA and QUnit files are detected and excluded from raising: both already fail a test by default when it completes without running an assertion, so the misleading \"passed\" outcome this rule targets does not occur there. Jest and Jasmine files are detected and excluded from raising too: unlike Bun, Jest has neither an in-body skip call nor a declarative `skipIf`\\-style alternative, so there is no fix to suggest; Jasmine is not covered by this version of the rule even though it has its own in-body skip mechanism (`pending()`)."}]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [x] [67795f3b-94e5-465e-8755-58d5d3cbc999] `typescript:S8968` — Call \`this.skip()\` instead of returning early. (src/test/componentCommands.test.ts)

### End Findings

- [x] Scan findings are resolved and cleared by the latest scanner results
- [ ] Verify changes with local tests


## Work Log

### 2026-12-31T01:18:24.681Z - Scanner import

Scanner findings: 1 resolved, 0 open, 0 unknown.

### 2026-12-31T01:03:27.077Z - Scanner import

Scanner findings: 1 resolved, 0 open, 0 unknown. Status changed to completed.

### 2026-12-31T00:30:12.183Z - Scanner import

Scanner findings: 0 resolved, 1 open, 0 unknown.


## Resume Context

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-31T01:18:24.681Z. Scanner findings: 1 resolved, 0 open, 0 unknown.
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->

