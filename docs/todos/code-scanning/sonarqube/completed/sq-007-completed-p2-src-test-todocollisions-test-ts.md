---
status: completed
priority: p2
issue_id: "sq-007"
tags: [code-scanning, sonarqube]
dependencies: []
scan_identity: 1d3b89995a6abf896ddbc335e7bd5b690aeae22f558bb5872d62ad5d0de82c4c
scan_source: sonarqube
scan_scope: "sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351"
scan_grouping: file
scan_target: "src/test/todoCollisions.test.ts"
scan_refreshed_at: "2026-12-14T23:54:53.176Z"
scan_analysis_branch: "main"
scan_analyzed_at: "2026-12-14T09:56:54.000Z"
scan_review_required: false
---

# SonarQube: src/test/todoCollisions.test.ts

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-14T23:54:53.176Z

**Branch:** main

**Latest analysis reported by SonarQube:** 2026-12-14T09:56:54.000Z

0 reported; 3 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### File: src/test/todoCollisions.test.ts | Line: not reported

**Rule:** typescript:S9073

**Problem:** This composite assertion hides which condition failed; split it to make failures actionable.

**Severity:** MAJOR

**Observation:** Cleared because it was absent from the latest successful result.

[View finding 094d91e0-f9a3-49a3-a066-f14231a1de5e](sonarqube-issue://open?key=094d91e0-f9a3-49a3-a066-f14231a1de5e&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: src/test/todoCollisions.test.ts | Line: not reported

**Rule:** typescript:S9073

**Problem:** This composite assertion hides which condition failed; split it to make failures actionable.

**Severity:** MAJOR

**Observation:** Cleared because it was absent from the latest successful result.

[View finding 1846e930-13c1-4523-baf6-3deeacdecf7e](sonarqube-issue://open?key=1846e930-13c1-4523-baf6-3deeacdecf7e&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: src/test/todoCollisions.test.ts | Line: not reported

**Rule:** typescript:S9073

**Problem:** This composite assertion hides which condition failed; split it to make failures actionable.

**Severity:** MAJOR

**Observation:** Cleared because it was absent from the latest successful result.

[View finding fd04cd67-ed6b-4b3a-b4fc-d57c895a910e](sonarqube-issue://open?key=fd04cd67-ed6b-4b3a-b4fc-d57c895a910e&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

### Rule: Composite assertions should be split

**Rule ID:** typescript:S9073

#### Why is this an issue?

When an assertion combines independent conditions, its failure does not identify which condition was not satisfied. Splitting the conditions into separate assertions produces a more precise failure and makes the problem easier to diagnose.

However, `&&` is also commonly used to express one cohesive check on a single value. When one operand checks that a value exists, has a given type, or has a given shape, and every remaining operand only uses that same value, the conditions are not independent: the later operands rely on the earlier check. Such guard chains should remain a single assertion and are not reported:

```
import assert from 'node:assert/strict';

assert(primaryColumns[0] && primaryColumns[0].length > 0);
assert(typeof value === 'object' && value !== null);
assert(Array.isArray(value) && value.length > 0);
assert(isNonEmpty(list) && list[0].id);
assert(value instanceof Error && value.message);
assert('create' in rule && typeof rule.create === 'function');
assert(rule && typeof rule === 'object' && typeof rule.create === 'function');
```

Conditions that only happen to involve the same value are still independent and are reported. In particular, comparing a property is a check on that property rather than on the object that holds it:

```
import assert from 'node:assert/strict';

assert(index >= 0 && index < items.length); // Noncompliant: two independent bounds
assert(result.kind === 'success' && result.value); // Noncompliant: two independent properties
```

##### What is the potential impact?

When a composite assertion fails, developers spend extra time deciphering which condition broke. Opaque failure messages slow down debugging and make flaky or partial regressions harder to diagnose. Splitting assertions keeps each check independent and produces clearer failure reports.

#### References

##### Documentation

*   Node.js Documentation - [`assert`](https://nodejs.org/api/assert.html#assertvalue-message)
*   Jest Documentation - [`toBeTruthy` and `toBeFalsy`](https://jestjs.io/docs/expect#tobetruthy)
*   Vitest Documentation - [`toBeTruthy` and `toBeFalsy`](https://vitest.dev/api/expect#tobetruthy)
*   Bun Documentation - [Matchers](https://bun.com/docs/test/writing-tests#matchers)

#### How to fix it

Split composite assertions into separate assertion statements, one per independent condition. For `assert.ok(!(a || b))` or `expect(a || b).toBeFalsy()`, write separate assertions for each condition.

This applies to:

*   `assert.ok(a && b)` or `expect(a && b).toBeTruthy()` (and longer `&&` chains) that combine independent conditions
*   `assert.ok(!(a || b))`, `expect(a || b).toBeFalsy()`, or `expect(a || b).not.toBeTruthy()` (requiring every condition in an `||` expression to be falsy)
*   `expect(!(a && b)).toBeFalsy()` (equivalent to requiring every condition in `a && b` to be truthy)

Plain `a || b` truthiness assertions are not reported because replacing them with separate assertions would change the test to require both conditions. Comparisons such as `expect(a && b).toBe(true)` are also outside the scope of this rule.

##### Noncompliant code example

```
import assert from 'node:assert/strict';

assert.ok(user.isActive && user.isVerified); // Noncompliant: This composite assertion hides which condition failed; split it to make failures actionable
```

##### Compliant solution

```
import assert from 'node:assert/strict';

assert.ok(user.isActive);
assert.ok(user.isVerified);
```

##### Noncompliant code example

```
import assert from 'node:assert/strict';

assert(!(user.isBlocked || user.isSuspended)); // Noncompliant: This composite assertion hides which condition failed; split it to make failures actionable
```

##### Compliant solution

```
import assert from 'node:assert/strict';

assert(!user.isBlocked);
assert(!user.isSuspended);
```

##### Noncompliant code example

```
import { expect } from 'vitest';

expect(user.isActive && user.isVerified).toBeTruthy(); // Noncompliant: This composite assertion hides which condition failed; split it to make failures actionable
```

##### Compliant solution

```
import { expect } from 'vitest';

expect(user.isActive).toBeTruthy();
expect(user.isVerified).toBeTruthy();
```

##### Noncompliant code example

```
import { expect } from 'bun:test';

expect(user.isBlocked || user.isSuspended).toBeFalsy(); // Noncompliant: This composite assertion hides which condition failed; split it to make failures actionable
```

##### Compliant solution

```
import { expect } from 'bun:test';

expect(user.isBlocked).toBeFalsy();
expect(user.isSuspended).toBeFalsy();
```

##### Noncompliant code example

```
import { expect } from '@jest/globals';

expect(user.isBlocked || user.isSuspended).not.toBeTruthy(); // Noncompliant: This composite assertion hides which condition failed; split it to make failures actionable
```

##### Compliant solution

```
import { expect } from '@jest/globals';

expect(user.isBlocked).not.toBeTruthy();
expect(user.isSuspended).not.toBeTruthy();
```

##### Noncompliant code example

```
import { expect } from 'bun:test';

expect(!(user.isActive && user.isVerified)).toBeFalsy(); // Noncompliant: This composite assertion hides which condition failed; split it to make failures actionable
```

##### Compliant solution

```
import { expect } from 'bun:test';

expect(user.isActive).toBeTruthy();
expect(user.isVerified).toBeTruthy();
```

#### Overview

Composite assertions combine several conditions in one assertion. This rule raises an issue when a Node.js `assert` call or a Jest-like truthiness matcher combines independent conditions with `&&`, or asserts that every condition in an `||` expression is false.

The rule applies only to assertions in test code.

<!-- agendo:scan-snapshot
{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"src/test/todoCollisions.test.ts","version":1,"retrievedAt":"2026-12-14T23:54:53.176Z","analysisBranch":"main","analyzedAt":"2026-12-14T09:56:54.000Z","findings":[{"id":"094d91e0-f9a3-49a3-a066-f14231a1de5e","rule":"typescript:S9073","severity":"MAJOR","message":"This composite assertion hides which condition failed; split it to make failures actionable.","path":"src/test/todoCollisions.test.ts","returned":false},{"id":"1846e930-13c1-4523-baf6-3deeacdecf7e","rule":"typescript:S9073","severity":"MAJOR","message":"This composite assertion hides which condition failed; split it to make failures actionable.","path":"src/test/todoCollisions.test.ts","returned":false},{"id":"fd04cd67-ed6b-4b3a-b4fc-d57c895a910e","rule":"typescript:S9073","severity":"MAJOR","message":"This composite assertion hides which condition failed; split it to make failures actionable.","path":"src/test/todoCollisions.test.ts","returned":false}],"rules":[{"id":"typescript:S9073","title":"Composite assertions should be split","description":"#### Why is this an issue?\n\nWhen an assertion combines independent conditions, its failure does not identify which condition was not satisfied. Splitting the conditions into separate assertions produces a more precise failure and makes the problem easier to diagnose.\n\nHowever, `&&` is also commonly used to express one cohesive check on a single value. When one operand checks that a value exists, has a given type, or has a given shape, and every remaining operand only uses that same value, the conditions are not independent: the later operands rely on the earlier check. Such guard chains should remain a single assertion and are not reported:\n\n```\nimport assert from 'node:assert/strict';\n\nassert(primaryColumns[0] && primaryColumns[0].length > 0);\nassert(typeof value === 'object' && value !== null);\nassert(Array.isArray(value) && value.length > 0);\nassert(isNonEmpty(list) && list[0].id);\nassert(value instanceof Error && value.message);\nassert('create' in rule && typeof rule.create === 'function');\nassert(rule && typeof rule === 'object' && typeof rule.create === 'function');\n```\n\nConditions that only happen to involve the same value are still independent and are reported. In particular, comparing a property is a check on that property rather than on the object that holds it:\n\n```\nimport assert from 'node:assert/strict';\n\nassert(index >= 0 && index \u003c items.length); // Noncompliant: two independent bounds\nassert(result.kind === 'success' && result.value); // Noncompliant: two independent properties\n```\n\n##### What is the potential impact?\n\nWhen a composite assertion fails, developers spend extra time deciphering which condition broke. Opaque failure messages slow down debugging and make flaky or partial regressions harder to diagnose. Splitting assertions keeps each check independent and produces clearer failure reports.\n\n#### References\n\n##### Documentation\n\n*   Node.js Documentation - [`assert`](https://nodejs.org/api/assert.html#assertvalue-message)\n*   Jest Documentation - [`toBeTruthy` and `toBeFalsy`](https://jestjs.io/docs/expect#tobetruthy)\n*   Vitest Documentation - [`toBeTruthy` and `toBeFalsy`](https://vitest.dev/api/expect#tobetruthy)\n*   Bun Documentation - [Matchers](https://bun.com/docs/test/writing-tests#matchers)\n\n#### How to fix it\n\nSplit composite assertions into separate assertion statements, one per independent condition. For `assert.ok(!(a || b))` or `expect(a || b).toBeFalsy()`, write separate assertions for each condition.\n\nThis applies to:\n\n*   `assert.ok(a && b)` or `expect(a && b).toBeTruthy()` (and longer `&&` chains) that combine independent conditions\n*   `assert.ok(!(a || b))`, `expect(a || b).toBeFalsy()`, or `expect(a || b).not.toBeTruthy()` (requiring every condition in an `||` expression to be falsy)\n*   `expect(!(a && b)).toBeFalsy()` (equivalent to requiring every condition in `a && b` to be truthy)\n\nPlain `a || b` truthiness assertions are not reported because replacing them with separate assertions would change the test to require both conditions. Comparisons such as `expect(a && b).toBe(true)` are also outside the scope of this rule.\n\n##### Noncompliant code example\n\n```\nimport assert from 'node:assert/strict';\n\nassert.ok(user.isActive && user.isVerified); // Noncompliant: This composite assertion hides which condition failed; split it to make failures actionable\n```\n\n##### Compliant solution\n\n```\nimport assert from 'node:assert/strict';\n\nassert.ok(user.isActive);\nassert.ok(user.isVerified);\n```\n\n##### Noncompliant code example\n\n```\nimport assert from 'node:assert/strict';\n\nassert(!(user.isBlocked || user.isSuspended)); // Noncompliant: This composite assertion hides which condition failed; split it to make failures actionable\n```\n\n##### Compliant solution\n\n```\nimport assert from 'node:assert/strict';\n\nassert(!user.isBlocked);\nassert(!user.isSuspended);\n```\n\n##### Noncompliant code example\n\n```\nimport { expect } from 'vitest';\n\nexpect(user.isActive && user.isVerified).toBeTruthy(); // Noncompliant: This composite assertion hides which condition failed; split it to make failures actionable\n```\n\n##### Compliant solution\n\n```\nimport { expect } from 'vitest';\n\nexpect(user.isActive).toBeTruthy();\nexpect(user.isVerified).toBeTruthy();\n```\n\n##### Noncompliant code example\n\n```\nimport { expect } from 'bun:test';\n\nexpect(user.isBlocked || user.isSuspended).toBeFalsy(); // Noncompliant: This composite assertion hides which condition failed; split it to make failures actionable\n```\n\n##### Compliant solution\n\n```\nimport { expect } from 'bun:test';\n\nexpect(user.isBlocked).toBeFalsy();\nexpect(user.isSuspended).toBeFalsy();\n```\n\n##### Noncompliant code example\n\n```\nimport { expect } from '@jest/globals';\n\nexpect(user.isBlocked || user.isSuspended).not.toBeTruthy(); // Noncompliant: This composite assertion hides which condition failed; split it to make failures actionable\n```\n\n##### Compliant solution\n\n```\nimport { expect } from '@jest/globals';\n\nexpect(user.isBlocked).not.toBeTruthy();\nexpect(user.isSuspended).not.toBeTruthy();\n```\n\n##### Noncompliant code example\n\n```\nimport { expect } from 'bun:test';\n\nexpect(!(user.isActive && user.isVerified)).toBeFalsy(); // Noncompliant: This composite assertion hides which condition failed; split it to make failures actionable\n```\n\n##### Compliant solution\n\n```\nimport { expect } from 'bun:test';\n\nexpect(user.isActive).toBeTruthy();\nexpect(user.isVerified).toBeTruthy();\n```\n\n#### Overview\n\nComposite assertions combine several conditions in one assertion. This rule raises an issue when a Node.js `assert` call or a Jest-like truthiness matcher combines independent conditions with `&&`, or asserts that every condition in an `||` expression is false.\n\nThe rule applies only to assertions in test code."}],"clearedIds":["094d91e0-f9a3-49a3-a066-f14231a1de5e","1846e930-13c1-4523-baf6-3deeacdecf7e","fd04cd67-ed6b-4b3a-b4fc-d57c895a910e"]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"default","branch":null,"snapshot":{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"src/test/todoCollisions.test.ts","version":1,"retrievedAt":"2026-12-14T23:54:53.176Z","analysisBranch":"main","analyzedAt":"2026-12-14T09:56:54.000Z","findings":[{"id":"094d91e0-f9a3-49a3-a066-f14231a1de5e","rule":"typescript:S9073","severity":"MAJOR","message":"This composite assertion hides which condition failed; split it to make failures actionable.","path":"src/test/todoCollisions.test.ts","returned":false},{"id":"1846e930-13c1-4523-baf6-3deeacdecf7e","rule":"typescript:S9073","severity":"MAJOR","message":"This composite assertion hides which condition failed; split it to make failures actionable.","path":"src/test/todoCollisions.test.ts","returned":false},{"id":"fd04cd67-ed6b-4b3a-b4fc-d57c895a910e","rule":"typescript:S9073","severity":"MAJOR","message":"This composite assertion hides which condition failed; split it to make failures actionable.","path":"src/test/todoCollisions.test.ts","returned":false}],"rules":[{"id":"typescript:S9073","title":"Composite assertions should be split","description":"#### Why is this an issue?\n\nWhen an assertion combines independent conditions, its failure does not identify which condition was not satisfied. Splitting the conditions into separate assertions produces a more precise failure and makes the problem easier to diagnose.\n\nHowever, `&&` is also commonly used to express one cohesive check on a single value. When one operand checks that a value exists, has a given type, or has a given shape, and every remaining operand only uses that same value, the conditions are not independent: the later operands rely on the earlier check. Such guard chains should remain a single assertion and are not reported:\n\n```\nimport assert from 'node:assert/strict';\n\nassert(primaryColumns[0] && primaryColumns[0].length \u003e 0);\nassert(typeof value === 'object' && value !== null);\nassert(Array.isArray(value) && value.length \u003e 0);\nassert(isNonEmpty(list) && list[0].id);\nassert(value instanceof Error && value.message);\nassert('create' in rule && typeof rule.create === 'function');\nassert(rule && typeof rule === 'object' && typeof rule.create === 'function');\n```\n\nConditions that only happen to involve the same value are still independent and are reported. In particular, comparing a property is a check on that property rather than on the object that holds it:\n\n```\nimport assert from 'node:assert/strict';\n\nassert(index \u003e= 0 && index \u003c items.length); // Noncompliant: two independent bounds\nassert(result.kind === 'success' && result.value); // Noncompliant: two independent properties\n```\n\n##### What is the potential impact?\n\nWhen a composite assertion fails, developers spend extra time deciphering which condition broke. Opaque failure messages slow down debugging and make flaky or partial regressions harder to diagnose. Splitting assertions keeps each check independent and produces clearer failure reports.\n\n#### References\n\n##### Documentation\n\n*   Node.js Documentation - [`assert`](https://nodejs.org/api/assert.html#assertvalue-message)\n*   Jest Documentation - [`toBeTruthy` and `toBeFalsy`](https://jestjs.io/docs/expect#tobetruthy)\n*   Vitest Documentation - [`toBeTruthy` and `toBeFalsy`](https://vitest.dev/api/expect#tobetruthy)\n*   Bun Documentation - [Matchers](https://bun.com/docs/test/writing-tests#matchers)\n\n#### How to fix it\n\nSplit composite assertions into separate assertion statements, one per independent condition. For `assert.ok(!(a || b))` or `expect(a || b).toBeFalsy()`, write separate assertions for each condition.\n\nThis applies to:\n\n*   `assert.ok(a && b)` or `expect(a && b).toBeTruthy()` (and longer `&&` chains) that combine independent conditions\n*   `assert.ok(!(a || b))`, `expect(a || b).toBeFalsy()`, or `expect(a || b).not.toBeTruthy()` (requiring every condition in an `||` expression to be falsy)\n*   `expect(!(a && b)).toBeFalsy()` (equivalent to requiring every condition in `a && b` to be truthy)\n\nPlain `a || b` truthiness assertions are not reported because replacing them with separate assertions would change the test to require both conditions. Comparisons such as `expect(a && b).toBe(true)` are also outside the scope of this rule.\n\n##### Noncompliant code example\n\n```\nimport assert from 'node:assert/strict';\n\nassert.ok(user.isActive && user.isVerified); // Noncompliant: This composite assertion hides which condition failed; split it to make failures actionable\n```\n\n##### Compliant solution\n\n```\nimport assert from 'node:assert/strict';\n\nassert.ok(user.isActive);\nassert.ok(user.isVerified);\n```\n\n##### Noncompliant code example\n\n```\nimport assert from 'node:assert/strict';\n\nassert(!(user.isBlocked || user.isSuspended)); // Noncompliant: This composite assertion hides which condition failed; split it to make failures actionable\n```\n\n##### Compliant solution\n\n```\nimport assert from 'node:assert/strict';\n\nassert(!user.isBlocked);\nassert(!user.isSuspended);\n```\n\n##### Noncompliant code example\n\n```\nimport { expect } from 'vitest';\n\nexpect(user.isActive && user.isVerified).toBeTruthy(); // Noncompliant: This composite assertion hides which condition failed; split it to make failures actionable\n```\n\n##### Compliant solution\n\n```\nimport { expect } from 'vitest';\n\nexpect(user.isActive).toBeTruthy();\nexpect(user.isVerified).toBeTruthy();\n```\n\n##### Noncompliant code example\n\n```\nimport { expect } from 'bun:test';\n\nexpect(user.isBlocked || user.isSuspended).toBeFalsy(); // Noncompliant: This composite assertion hides which condition failed; split it to make failures actionable\n```\n\n##### Compliant solution\n\n```\nimport { expect } from 'bun:test';\n\nexpect(user.isBlocked).toBeFalsy();\nexpect(user.isSuspended).toBeFalsy();\n```\n\n##### Noncompliant code example\n\n```\nimport { expect } from '@jest/globals';\n\nexpect(user.isBlocked || user.isSuspended).not.toBeTruthy(); // Noncompliant: This composite assertion hides which condition failed; split it to make failures actionable\n```\n\n##### Compliant solution\n\n```\nimport { expect } from '@jest/globals';\n\nexpect(user.isBlocked).not.toBeTruthy();\nexpect(user.isSuspended).not.toBeTruthy();\n```\n\n##### Noncompliant code example\n\n```\nimport { expect } from 'bun:test';\n\nexpect(!(user.isActive && user.isVerified)).toBeFalsy(); // Noncompliant: This composite assertion hides which condition failed; split it to make failures actionable\n```\n\n##### Compliant solution\n\n```\nimport { expect } from 'bun:test';\n\nexpect(user.isActive).toBeTruthy();\nexpect(user.isVerified).toBeTruthy();\n```\n\n#### Overview\n\nComposite assertions combine several conditions in one assertion. This rule raises an issue when a Node.js `assert` call or a Jest-like truthiness matcher combines independent conditions with `&&`, or asserts that every condition in an `||` expression is false.\n\nThe rule applies only to assertions in test code."}],"clearedIds":["094d91e0-f9a3-49a3-a066-f14231a1de5e","1846e930-13c1-4523-baf6-3deeacdecf7e","fd04cd67-ed6b-4b3a-b4fc-d57c895a910e"]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [x] [094d91e0-f9a3-49a3-a066-f14231a1de5e] `typescript:S9073` — This composite assertion hides which condition failed; split it to make failures actionable. (src/test/todoCollisions.test.ts) (not returned)
- [x] [1846e930-13c1-4523-baf6-3deeacdecf7e] `typescript:S9073` — This composite assertion hides which condition failed; split it to make failures actionable. (src/test/todoCollisions.test.ts) (not returned)
- [x] [fd04cd67-ed6b-4b3a-b4fc-d57c895a910e] `typescript:S9073` — This composite assertion hides which condition failed; split it to make failures actionable. (src/test/todoCollisions.test.ts) (not returned)

### End Findings

- [x] Scan findings are resolved and cleared by the latest scanner results
- [x] Verify changes with local tests


## Resume Context

### Previous context

**Current state:** The current imported SonarQube default-branch result reports zero findings for this todo; non-returned findings are treated as cleared per user instruction. Tests and compilation are verified.

**Next step:** None; lifecycle transition completed.

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-14T23:54:53.176Z. Scanner findings: 0 resolved, 0 open, 0 unknown, 3 cleared (not returned).
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->


## Work Log

### 2026-12-14T23:54:53.176Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 3 cleared (not returned).

### 2026-12-14T04:30:37.408Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 3 cleared (not returned).

### 2026-12-14T03:30:20.180Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 3 cleared (not returned).

### 2026-12-14T02:15:57.324Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 3 cleared (not returned).

### 2026-12-14T02:12:35.699Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 3 cleared (not returned).

### 2026-12-09T06:45:16.417Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 3 cleared (not returned).

### 2026-10-27 - Independent collision assertions

- Split clipboard-content and regular/scanner collision-filter assertions into independently actionable checks
- Preserved the earlier exact-output collision-message regression and all existing test setup/cleanup
- Parent fresh SonarQube `analyze_code_snippet` of the complete updated test source (`ts`, `TEST`, project key from `sonar-project.properties`) returned zero issues; the reported size limitation did not prevent this parent analysis
- Real extension-host verification reports 342 passing tests with only the known scanner-title fixture/assertion failure; collision tests pass
- Full-project scan criterion remains unchecked; no remote clearance claimed

### 2026-11-26 - SonarQube clearance and completion

**By:** Kilo

**Actions:**

- Reviewed imported SonarQube result retrieved 2026-11-26T10:07:09.106Z for the Default branch; zero findings were returned for this target. Per user instruction, findings absent from this result count as verified clearance.
- `npm test`: 563 passing; `npm run compile`: passed.
- Moved this todo from `ready` to `completed`, checked the verification criterion, and set `scan_review_required: false`.

**Learnings:**

- The imported default-branch result and user-approved clearance rule satisfy the pending scan verification criterion.

