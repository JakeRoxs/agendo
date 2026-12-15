---
status: completed
priority: p2
issue_id: "sq-002"
tags: [code-scanning, sonarqube]
dependencies: []
scan_identity: edb008407a843dd7c516f3c66dedae5d61d764787bb58917429e5a5e0426f2b7
scan_source: sonarqube
scan_scope: "https://sonarqube.jakesws.xyz/#JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351"
scan_grouping: file
scan_target: "src/extension.ts"
scan_refreshed_at: "2026-12-14T23:54:53.176Z"
scan_analysis_branch: "main"
scan_analyzed_at: "2026-12-14T09:56:54.000Z"
scan_review_required: false
---

# SonarQube: src/extension.ts

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-14T23:54:53.176Z

**Branch:** main

**Latest analysis reported by SonarQube:** 2026-12-14T09:56:54.000Z

2 reported; 2 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### File: src/extension.ts | Line: not reported

**Rule:** typescript:S7778

**Problem:** Do not call \`Array\#push()\` multiple times.

**Severity:** MINOR

[View finding 2f5d1613-d0ed-425f-a12b-88e6680b6c23](<https://sonarqube.jakesws.xyz/project/issues?id=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351&issues=2f5d1613-d0ed-425f-a12b-88e6680b6c23>)

#### File: src/extension.ts | Line: not reported

**Rule:** typescript:S7778

**Problem:** Merge these Array\#push() calls into a single call with multiple arguments.

**Severity:** MINOR

[View finding 3ebd73b0-84cc-413e-a663-aa83401863ba](<https://sonarqube.jakesws.xyz/project/issues?id=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351&issues=3ebd73b0-84cc-413e-a663-aa83401863ba>)

#### File: src/extension.ts | Line: not reported

**Rule:** typescript:S4624

**Problem:** Refactor this code to not use nested template literals.

**Severity:** MAJOR

**Observation:** Cleared because it was absent from the latest successful result.

[View finding 517131c4-82cd-4ab9-beb5-fe92d9738fe1](<https://sonarqube.jakesws.xyz/project/issues?id=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351&issues=517131c4-82cd-4ab9-beb5-fe92d9738fe1>)

#### File: src/extension.ts | Line: not reported

**Rule:** typescript:S1871

**Problem:** This case's code block is the same as the block for the case on line 107.

**Severity:** MAJOR

**Observation:** Cleared because it was absent from the latest successful result.

[View finding c2a22096-7325-42b2-880d-232d28240756](<https://sonarqube.jakesws.xyz/project/issues?id=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351&issues=c2a22096-7325-42b2-880d-232d28240756>)

### Rule: Two branches in a conditional structure should not have exactly the same implementation

**Rule ID:** typescript:S1871

#### Why is this an issue?

When the same code is duplicated in two or more separate branches of a conditional, it can make the code harder to understand, maintain, and can potentially introduce bugs if one instance of the code is changed but others are not.

Having two `cases` in a `switch` statement or two branches in an `if` chain with the same implementation is at best duplicate code, and at worst a coding error.

```
if (a >= 0 && a < 10) {
  doFirstThing();
  doTheThing();
}
else if (a >= 10 && a < 20) {
  doTheOtherThing();
}
else if (a >= 20 && a < 50) {
  doFirstThing();
  doTheThing();  // Noncompliant; duplicates first condition
}
else {
  doTheRest();
}
```

```
switch (i) {
  case 1:
    doFirstThing();
    doSomething();
    break;
  case 2:
    doSomethingDifferent();
    break;
  case 3:  // Noncompliant; duplicates case 1's implementation
    doFirstThing();
    doSomething();
    break;
  default:
    doTheRest();
}
```

If the same logic is truly needed for both instances, then:

*   in an `if` chain they should be combined

```
if ((a >= 0 && a < 10) || (a >= 20 && a < 50)) { // Compliant
  doFirstThing();
  doTheThing();
}
else if (a >= 10 && a < 20) {
  doTheOtherThing();
}
else {
  doTheRest();
}
```

*   for a `switch`, one should fall through to the other

```
switch (i) {
  case 1:
  case 3: // Compliant
    doFirstThing();
    doSomething();
    break;
  case 2:
    doSomethingDifferent();
    break;
  default:
    doTheRest();
}
```

When all blocks are identical, either this rule will trigger if there is no default clause or rule [S3923](/coding_rules#rule_key=javascript%3AS3923) will raise if there is a default clause.

##### Exceptions

Unless all blocks are identical, blocks in an `if` chain that contain a single line of code are ignored. The same applies to blocks in a `switch` statement that contains a single line of code with or without a following `break`.

```
if (a == 1) {
  doSomething();  // Compliant, usually this is done on purpose to increase the readability
} else if (a == 2) {
  doSomethingElse();
} else {
  doSomething();
}
```

#### References

##### Related rules

*   [S3923](/coding_rules#rule_key=javascript%3AS3923) - All branches in a conditional structure should not have exactly the same implementation

### Rule: Template literals should not be nested

**Rule ID:** typescript:S4624

#### Why is this an issue?

Template literals, also known as template strings, allow for string interpolation and multiline strings in JavaScript. They provide a more convenient and flexible way to work with strings compared to traditional string concatenation or manipulation.

Template literals are delimited with the backtick ``(`)`` character. They are a convenient way to include variables or expressions within a string using placeholders `` `${expression}` `` in the string and evaluate them dynamically.

However, nesting template literals can make the code less readable. With each nested template literal, the code becomes more complex and harder to understand. It can be challenging to keep track of the opening and closing backticks and properly escape characters if needed.

```
const color = "red";
const count = 3;
const message = `I have ${color ? `${count} ${color}` : count} apples`; // Noncompliant: nested template strings not easy to read
```

In such situations, moving the nested template into a separate statement is preferable.

```
const color = "red";
const count = 3;
const apples = color ? `${count} ${color}` : count;
const message = `I have ${apples} apples`;
```

The rule makes an exception for nested template literals spanning multiple lines. It allows you to visually separate different sections and gives you more freedom in formatting your text, including line breaks, indentation, and other formatting elements, enhancing readability.

```
const name = 'John';
const age = 42;

const message = `Hello ${name}!
You are ${age} years old.
${`This is a nested template literal.`}
It can span multiple lines.`;
```

#### References

##### Documentation

*   MDN web docs - [Template literals (Template strings)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Template_literals)

### Rule: Multiple consecutive calls to methods that accept multiple arguments should be combined

**Rule ID:** typescript:S7778

#### Why is this an issue?

Making multiple consecutive calls to methods that accept multiple arguments creates unnecessary overhead and reduces code readability.

Methods like `Array#push()`, `Element#classList.add()`, `Element#classList.remove()`, and `importScripts()` are designed to accept multiple arguments in a single call. When you make multiple separate calls instead of one combined call, you create several issues:

*   **Performance overhead**: Each method call has a small performance cost. Multiple calls mean multiple function invocations, parameter processing, and potential DOM updates (for classList methods).
*   **Reduced readability**: Multiple lines doing similar operations make the code longer and harder to scan quickly.
*   **Inconsistent patterns**: Using single calls when multiple arguments are supported goes against the intended API design.

For example, calling `array.push(1); array.push(2);` requires two separate function calls, while `array.push(1, 2)` accomplishes the same result with one call. Similarly, `element.classList.add('foo'); element.classList.add('bar');` triggers two DOM updates, while `element.classList.add('foo', 'bar')` can be optimized by the browser into a single update.

##### What is the potential impact?

The impact is primarily on code maintainability and minor performance improvements. While the performance gain from combining calls is usually small, it can be noticeable in performance-critical code or when dealing with many DOM manipulations. The main benefit is improved code readability and consistency with JavaScript API best practices.

##### How to fix?

Combine multiple consecutive `Array#push()` calls into a single call with multiple arguments.

##### Non-compliant code example

```
const items = [];
items.push(1); // Noncompliant
items.push(2, 3); // Noncompliant
```

##### Compliant code example

```
const items = [];
items.push(1, 2, 3);
```

##### How to fix in Web Workers?

Combine multiple consecutive `importScripts()` calls into a single call.

##### Non-compliant code example

```
importScripts('https://example.com/lib1.js'); // Noncompliant
importScripts('https://example.com/lib2.js'); // Noncompliant
```

##### Compliant code example

```
importScripts(
  'https://example.com/lib1.js',
  'https://example.com/lib2.js'
);
```

##### Documentation

*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [prefer-single-call](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/prefer-single-call.md)
*   Array.prototype.push() - MDN - [Documentation for the Array push method that accepts multiple arguments](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/push)
*   Element.classList - MDN - [Documentation for the classList API including add() and remove() methods](https://developer.mozilla.org/en-US/docs/Web/API/Element/classList)
*   WorkerGlobalScope.importScripts() - MDN - [Documentation for the importScripts method in Web Workers](https://developer.mozilla.org/en-US/docs/Web/API/WorkerGlobalScope/importScripts)

#### Overview

This rule raises an issue when multiple consecutive calls are made to `Array#push()`, `Element#classList.add()`, `Element#classList.remove()`, or `importScripts()` on the same object.

<!-- agendo:scan-snapshot
{"source":"sonarqube","scope":"https://sonarqube.jakesws.xyz/#JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"src/extension.ts","version":1,"retrievedAt":"2026-12-14T23:54:53.176Z","analysisBranch":"main","analyzedAt":"2026-12-14T09:56:54.000Z","findings":[{"id":"2f5d1613-d0ed-425f-a12b-88e6680b6c23","rule":"typescript:S7778","severity":"MINOR","message":"Do not call `Array#push()` multiple times.","path":"src/extension.ts","url":"https://sonarqube.jakesws.xyz/project/issues?id=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351&issues=2f5d1613-d0ed-425f-a12b-88e6680b6c23","resolved":true,"returned":true},{"id":"3ebd73b0-84cc-413e-a663-aa83401863ba","rule":"typescript:S7778","severity":"MINOR","message":"Merge these Array#push() calls into a single call with multiple arguments.","path":"src/extension.ts","url":"https://sonarqube.jakesws.xyz/project/issues?id=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351&issues=3ebd73b0-84cc-413e-a663-aa83401863ba","resolved":true,"returned":true},{"id":"517131c4-82cd-4ab9-beb5-fe92d9738fe1","rule":"typescript:S4624","severity":"MAJOR","message":"Refactor this code to not use nested template literals.","path":"src/extension.ts","url":"https://sonarqube.jakesws.xyz/project/issues?id=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351&issues=517131c4-82cd-4ab9-beb5-fe92d9738fe1","returned":false},{"id":"c2a22096-7325-42b2-880d-232d28240756","rule":"typescript:S1871","severity":"MAJOR","message":"This case's code block is the same as the block for the case on line 107.","path":"src/extension.ts","url":"https://sonarqube.jakesws.xyz/project/issues?id=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351&issues=c2a22096-7325-42b2-880d-232d28240756","returned":false}],"rules":[{"id":"typescript:S1871","title":"Two branches in a conditional structure should not have exactly the same implementation","description":"#### Why is this an issue?\n\nWhen the same code is duplicated in two or more separate branches of a conditional, it can make the code harder to understand, maintain, and can potentially introduce bugs if one instance of the code is changed but others are not.\n\nHaving two `cases` in a `switch` statement or two branches in an `if` chain with the same implementation is at best duplicate code, and at worst a coding error.\n\n```\nif (a >= 0 && a \u003c 10) {\n  doFirstThing();\n  doTheThing();\n}\nelse if (a >= 10 && a \u003c 20) {\n  doTheOtherThing();\n}\nelse if (a >= 20 && a \u003c 50) {\n  doFirstThing();\n  doTheThing();  // Noncompliant; duplicates first condition\n}\nelse {\n  doTheRest();\n}\n```\n\n```\nswitch (i) {\n  case 1:\n    doFirstThing();\n    doSomething();\n    break;\n  case 2:\n    doSomethingDifferent();\n    break;\n  case 3:  // Noncompliant; duplicates case 1's implementation\n    doFirstThing();\n    doSomething();\n    break;\n  default:\n    doTheRest();\n}\n```\n\nIf the same logic is truly needed for both instances, then:\n\n*   in an `if` chain they should be combined\n\n```\nif ((a >= 0 && a \u003c 10) || (a >= 20 && a \u003c 50)) { // Compliant\n  doFirstThing();\n  doTheThing();\n}\nelse if (a >= 10 && a \u003c 20) {\n  doTheOtherThing();\n}\nelse {\n  doTheRest();\n}\n```\n\n*   for a `switch`, one should fall through to the other\n\n```\nswitch (i) {\n  case 1:\n  case 3: // Compliant\n    doFirstThing();\n    doSomething();\n    break;\n  case 2:\n    doSomethingDifferent();\n    break;\n  default:\n    doTheRest();\n}\n```\n\nWhen all blocks are identical, either this rule will trigger if there is no default clause or rule [S3923](/coding_rules#rule_key=javascript%3AS3923) will raise if there is a default clause.\n\n##### Exceptions\n\nUnless all blocks are identical, blocks in an `if` chain that contain a single line of code are ignored. The same applies to blocks in a `switch` statement that contains a single line of code with or without a following `break`.\n\n```\nif (a == 1) {\n  doSomething();  // Compliant, usually this is done on purpose to increase the readability\n} else if (a == 2) {\n  doSomethingElse();\n} else {\n  doSomething();\n}\n```\n\n#### References\n\n##### Related rules\n\n*   [S3923](/coding_rules#rule_key=javascript%3AS3923) - All branches in a conditional structure should not have exactly the same implementation"},{"id":"typescript:S4624","title":"Template literals should not be nested","description":"#### Why is this an issue?\n\nTemplate literals, also known as template strings, allow for string interpolation and multiline strings in JavaScript. They provide a more convenient and flexible way to work with strings compared to traditional string concatenation or manipulation.\n\nTemplate literals are delimited with the backtick ``(`)`` character. They are a convenient way to include variables or expressions within a string using placeholders `` `${expression}` `` in the string and evaluate them dynamically.\n\nHowever, nesting template literals can make the code less readable. With each nested template literal, the code becomes more complex and harder to understand. It can be challenging to keep track of the opening and closing backticks and properly escape characters if needed.\n\n```\nconst color = \"red\";\nconst count = 3;\nconst message = `I have ${color ? `${count} ${color}` : count} apples`; // Noncompliant: nested template strings not easy to read\n```\n\nIn such situations, moving the nested template into a separate statement is preferable.\n\n```\nconst color = \"red\";\nconst count = 3;\nconst apples = color ? `${count} ${color}` : count;\nconst message = `I have ${apples} apples`;\n```\n\nThe rule makes an exception for nested template literals spanning multiple lines. It allows you to visually separate different sections and gives you more freedom in formatting your text, including line breaks, indentation, and other formatting elements, enhancing readability.\n\n```\nconst name = 'John';\nconst age = 42;\n\nconst message = `Hello ${name}!\nYou are ${age} years old.\n${`This is a nested template literal.`}\nIt can span multiple lines.`;\n```\n\n#### References\n\n##### Documentation\n\n*   MDN web docs - [Template literals (Template strings)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Template_literals)"},{"id":"typescript:S7778","title":"Multiple consecutive calls to methods that accept multiple arguments should be combined","description":"#### Why is this an issue?\n\nMaking multiple consecutive calls to methods that accept multiple arguments creates unnecessary overhead and reduces code readability.\n\nMethods like `Array#push()`, `Element#classList.add()`, `Element#classList.remove()`, and `importScripts()` are designed to accept multiple arguments in a single call. When you make multiple separate calls instead of one combined call, you create several issues:\n\n*   **Performance overhead**: Each method call has a small performance cost. Multiple calls mean multiple function invocations, parameter processing, and potential DOM updates (for classList methods).\n*   **Reduced readability**: Multiple lines doing similar operations make the code longer and harder to scan quickly.\n*   **Inconsistent patterns**: Using single calls when multiple arguments are supported goes against the intended API design.\n\nFor example, calling `array.push(1); array.push(2);` requires two separate function calls, while `array.push(1, 2)` accomplishes the same result with one call. Similarly, `element.classList.add('foo'); element.classList.add('bar');` triggers two DOM updates, while `element.classList.add('foo', 'bar')` can be optimized by the browser into a single update.\n\n##### What is the potential impact?\n\nThe impact is primarily on code maintainability and minor performance improvements. While the performance gain from combining calls is usually small, it can be noticeable in performance-critical code or when dealing with many DOM manipulations. The main benefit is improved code readability and consistency with JavaScript API best practices.\n\n##### How to fix?\n\nCombine multiple consecutive `Array#push()` calls into a single call with multiple arguments.\n\n##### Non-compliant code example\n\n```\nconst items = [];\nitems.push(1); // Noncompliant\nitems.push(2, 3); // Noncompliant\n```\n\n##### Compliant code example\n\n```\nconst items = [];\nitems.push(1, 2, 3);\n```\n\n##### How to fix in Web Workers?\n\nCombine multiple consecutive `importScripts()` calls into a single call.\n\n##### Non-compliant code example\n\n```\nimportScripts('https://example.com/lib1.js'); // Noncompliant\nimportScripts('https://example.com/lib2.js'); // Noncompliant\n```\n\n##### Compliant code example\n\n```\nimportScripts(\n  'https://example.com/lib1.js',\n  'https://example.com/lib2.js'\n);\n```\n\n##### Documentation\n\n*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [prefer-single-call](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/prefer-single-call.md)\n*   Array.prototype.push() - MDN - [Documentation for the Array push method that accepts multiple arguments](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/push)\n*   Element.classList - MDN - [Documentation for the classList API including add() and remove() methods](https://developer.mozilla.org/en-US/docs/Web/API/Element/classList)\n*   WorkerGlobalScope.importScripts() - MDN - [Documentation for the importScripts method in Web Workers](https://developer.mozilla.org/en-US/docs/Web/API/WorkerGlobalScope/importScripts)\n\n#### Overview\n\nThis rule raises an issue when multiple consecutive calls are made to `Array#push()`, `Element#classList.add()`, `Element#classList.remove()`, or `importScripts()` on the same object."}],"clearedIds":["517131c4-82cd-4ab9-beb5-fe92d9738fe1","c2a22096-7325-42b2-880d-232d28240756"]}
-->
<!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [x] [2f5d1613-d0ed-425f-a12b-88e6680b6c23] `typescript:S7778` — Do not call \`Array\#push()\` multiple times. (src/extension.ts)
- [x] [3ebd73b0-84cc-413e-a663-aa83401863ba] `typescript:S7778` — Merge these Array\#push() calls into a single call with multiple arguments. (src/extension.ts)
- [x] [517131c4-82cd-4ab9-beb5-fe92d9738fe1] `typescript:S4624` — Refactor this code to not use nested template literals. (src/extension.ts) (not returned)
- [x] [c2a22096-7325-42b2-880d-232d28240756] `typescript:S1871` — This case's code block is the same as the block for the case on line 107. (src/extension.ts) (not returned)

### End Findings

- [x] Scan findings are resolved and cleared by the latest scanner results
- [x] Verify changes with local tests


## Work Log

### 2026-12-14T23:54:53.176Z - Scanner import

Scanner findings: 2 resolved, 0 open, 0 unknown, 2 cleared (not returned).

### 2026-12-14T04:30:37.408Z - Scanner import

Scanner findings: 2 resolved, 0 open, 0 unknown, 2 cleared (not returned).

### 2026-12-14T03:30:20.180Z - Scanner import

Scanner findings: 2 resolved, 0 open, 0 unknown, 2 cleared (not returned).

### 2026-12-14T02:15:57.324Z - Scanner import

Scanner findings: 2 resolved, 0 open, 0 unknown, 2 cleared (not returned).

### 2026-12-14T02:12:35.699Z - Scanner import

Scanner findings: 2 resolved, 0 open, 0 unknown, 2 cleared (not returned).

### 2026-12-09T06:45:16.417Z - Scanner import

Scanner findings: 1 resolved, 0 open, 0 unknown, 2 cleared (not returned).

### 2026-10-27 - Activation readability cleanup

- Combining identical check-source/install switch branches and separating collision descriptions from the tooltip template
- Preserving command routing, result objects, and collision badge text
- Added settings action-routing assertions in the existing activation regression in `src/test/todoModel.test.ts`; both actions must invoke exactly one matching skill/canvas command and retain their result object
- Fresh SonarQube `analyze_code_snippet` on the complete final production file (`ts`, `MAIN`, project key from `sonar-project.properties`) returned zero issues
- Pre-crash test run compiled and linted successfully; unrelated repository timeout cascaded into activation mock failure, so verification is being repeated after recovery
- Recovered source edits were reviewed after the user-reported unrelated VS Code crash
- Final post-crash `npm test`: compilation and lint pass, 342 tests pass, including activation action routing; the only failure is the unchanged user-owned scanner-title fixture/assertion mismatch in `src/test/codeScanning.test.ts`
- `npm run test:canvas`: 247 pass and one unrelated existing error-message assertion failure; `git diff --check` passes

### 2026-11-26 - Current imported finding

- Workspace-file alias is now appended through a single returned array, avoiding repeated push calls while preserving de-duplication.
- `npm run compile`, `npm test` (563 passing), `npm run test:canvas` (301 passing), and `git diff --check` pass.
- No fresh Sonar analysis is available; scanner clearance remains open.


## Resume Context

### Previous context

**Current state:** Replaced workspace-file alias `directories.push()` with a conditional array return. Existing activation/discovery regressions pass.

**Next step:** Confirm the reported S7778 finding and previously imported findings in fresh SonarQube analysis.

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-14T23:54:53.176Z. Scanner findings: 2 resolved, 0 open, 0 unknown, 2 cleared (not returned).
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->

