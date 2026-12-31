---
status: completed
priority: p2
issue_id: "sq-033"
tags: [code-scanning, sonarqube]
dependencies: []
scan_identity: 4d9381627b199546c0bcb1db82cd9e2a170c8ff2377535be248a7f3400b5671c
scan_source: sonarqube
scan_scope: "sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351"
scan_grouping: file
scan_target: "resources/canvas/agendo-work-session/proposals.mjs"
scan_refreshed_at: "2026-12-16T06:07:37.459Z"
scan_analysis_branch: "main"
scan_analyzed_at: "2026-12-16T06:04:37.000Z"
scan_review_required: false
---

# resources/canvas/agendo-work-session/proposals.mjs

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-16T06:07:37.459Z

**Branch:** main

**Latest analysis reported by SonarQube:** 2026-12-16T06:04:37.000Z

3 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### File: resources/canvas/agendo-work-session/proposals.mjs | Line: not reported

**Rule:** javascript:S3358

**Problem:** Extract this nested ternary operation into an independent statement.

**Severity:** MAJOR

[View finding 9ae43767-1910-47ab-86bb-93a679a6629d](sonarqube-issue://open?key=9ae43767-1910-47ab-86bb-93a679a6629d&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: resources/canvas/agendo-work-session/proposals.mjs | Line: not reported

**Rule:** javascript:S7721

**Problem:** Move function 'updateState' to the outer scope.

**Severity:** MAJOR

[View finding bb4debf2-e8a8-4919-a0f5-d1b61c1ec4fe](sonarqube-issue://open?key=bb4debf2-e8a8-4919-a0f5-d1b61c1ec4fe&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: resources/canvas/agendo-work-session/proposals.mjs | Line: not reported

**Rule:** javascript:S7721

**Problem:** Move function 'findPendingChanges' to the outer scope.

**Severity:** MAJOR

[View finding c09aae16-f7aa-4f79-b5de-3bc9c943bd75](sonarqube-issue://open?key=c09aae16-f7aa-4f79-b5de-3bc9c943bd75&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

### Rule: Ternary operators should not be nested

**Rule ID:** javascript:S3358

#### Why is this an issue?

Nested ternaries are hard to read and can make the order of operations complex to understand.

```
function getReadableStatus(job) {
  return job.isRunning() ? "Running" : job.hasErrors() ? "Failed" : "Succeeded ";  // Noncompliant
}
```

Instead, use another line to express the nested operation in a separate statement.

```
function getReadableStatus(job) {
  if (job.isRunning()) {
    return "Running";
  }
  return job.hasErrors() ? "Failed" : "Succeeded";
}
```

##### Exceptions

This rule does not apply in JSX expressions to support conditional rendering and conditional attributes as long as the nesting happens in separate JSX expression containers, i.e. JSX elements embedding JavaScript code, as shown below:

```
return (
<>
  {isLoading ? (
    <Loader active />
  ) : (
    <Panel label={isEditing ? 'Open' : 'Not open'}>
      <a>{isEditing ? 'Close now' : 'Start now'}</a>
      <Checkbox onClick={!saving ? setSaving(saving => !saving) : null} />
    </Panel>
  )}
</>
);
```

If you have nested ternaries in the same JSX expression container, refactor your logic into a separate function like that:

```
function myComponent(condition) {
  if (condition < 0) {
    return '<DownSign>it is negative</DownSign>';
  } else if (condition > 0) {
    return '<UpSign>it is positive</UpSign>';
  } else {
    return '<BarSign>it is zero</BarSign>';
  }
}

return (
  {myComponent(foo)}
);
```

#### References

##### Articles & blog posts

*   Sonar - [Stop nesting ternaries in JavaScript](https://www.sonarsource.com/blog/stop-nesting-ternaries-javascript/)

### Rule: Functions should be moved to the highest possible scope

**Rule ID:** javascript:S7721

#### Why is this an issue?

When functions are defined in nested scopes unnecessarily, it creates several problems:

**Performance Impact**: Functions defined inside other functions are recreated every time the outer function runs. This wastes memory and processing time, especially in frequently called code.

**Engine Optimization**: JavaScript engines like V8 have optimization limits. Functions in nested scopes are harder to optimize, which can slow down your application.

**Code Readability**: Functions at higher scopes are easier to find and understand. When a function doesn’t depend on its surrounding context, placing it at the top level makes the code structure clearer.

**Memory Usage**: Each function instance takes up memory. Creating the same function repeatedly in nested scopes increases memory consumption unnecessarily.

The rule identifies functions that capture no variables from their enclosing scope, meaning they can be safely moved to a higher level without changing their behavior.

##### What is the potential impact?

Moving functions to appropriate scopes improves application performance by reducing function recreation overhead and enabling better JavaScript engine optimizations. It also enhances code maintainability by making function dependencies clearer and reducing memory usage in frequently executed code paths.

##### How to fix?

Move the function declaration to the module level when it doesn’t capture any variables from the enclosing scope.

##### Non-compliant code example

```
export function doFoo(foo) {
	// Does not capture anything from the scope
	function doBar(bar) { // Noncompliant
		return bar === 'bar';
	}

	return doBar;
}
```

##### Compliant code example

```
function doBar(bar) {
	return bar === 'bar';
}

export function doFoo(foo) {
	return doBar;
}
```

##### Documentation

*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [consistent-function-scoping](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/consistent-function-scoping.md)
*   JavaScript Function Hoisting - [MDN documentation on JavaScript hoisting behavior](https://developer.mozilla.org/en-US/docs/Glossary/Hoisting)

##### Standards

*   ESLint: prefer-const - [Related ESLint rule for variable declaration optimization](https://eslint.org/docs/latest/rules/prefer-const)

#### Overview

This is an issue when a function is defined in a nested scope but doesn’t use any variables from that scope, meaning it could be moved to a higher scope.

<!-- agendo:scan-snapshot
{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"resources/canvas/agendo-work-session/proposals.mjs","version":1,"retrievedAt":"2026-12-16T06:07:37.459Z","analysisBranch":"main","analyzedAt":"2026-12-16T06:04:37.000Z","findings":[{"id":"9ae43767-1910-47ab-86bb-93a679a6629d","rule":"javascript:S3358","severity":"MAJOR","message":"Extract this nested ternary operation into an independent statement.","path":"resources/canvas/agendo-work-session/proposals.mjs","resolved":true,"returned":true},{"id":"bb4debf2-e8a8-4919-a0f5-d1b61c1ec4fe","rule":"javascript:S7721","severity":"MAJOR","message":"Move function 'updateState' to the outer scope.","path":"resources/canvas/agendo-work-session/proposals.mjs","resolved":true,"returned":true},{"id":"c09aae16-f7aa-4f79-b5de-3bc9c943bd75","rule":"javascript:S7721","severity":"MAJOR","message":"Move function 'findPendingChanges' to the outer scope.","path":"resources/canvas/agendo-work-session/proposals.mjs","resolved":true,"returned":true}],"rules":[{"id":"javascript:S3358","title":"Ternary operators should not be nested","description":"#### Why is this an issue?\n\nNested ternaries are hard to read and can make the order of operations complex to understand.\n\n```\nfunction getReadableStatus(job) {\n  return job.isRunning() ? \"Running\" : job.hasErrors() ? \"Failed\" : \"Succeeded \";  // Noncompliant\n}\n```\n\nInstead, use another line to express the nested operation in a separate statement.\n\n```\nfunction getReadableStatus(job) {\n  if (job.isRunning()) {\n    return \"Running\";\n  }\n  return job.hasErrors() ? \"Failed\" : \"Succeeded\";\n}\n```\n\n##### Exceptions\n\nThis rule does not apply in JSX expressions to support conditional rendering and conditional attributes as long as the nesting happens in separate JSX expression containers, i.e. JSX elements embedding JavaScript code, as shown below:\n\n```\nreturn (\n\u003c>\n  {isLoading ? (\n    \u003cLoader active />\n  ) : (\n    \u003cPanel label={isEditing ? 'Open' : 'Not open'}>\n      \u003ca>{isEditing ? 'Close now' : 'Start now'}\u003c/a>\n      \u003cCheckbox onClick={!saving ? setSaving(saving => !saving) : null} />\n    \u003c/Panel>\n  )}\n\u003c/>\n);\n```\n\nIf you have nested ternaries in the same JSX expression container, refactor your logic into a separate function like that:\n\n```\nfunction myComponent(condition) {\n  if (condition \u003c 0) {\n    return '\u003cDownSign>it is negative\u003c/DownSign>';\n  } else if (condition > 0) {\n    return '\u003cUpSign>it is positive\u003c/UpSign>';\n  } else {\n    return '\u003cBarSign>it is zero\u003c/BarSign>';\n  }\n}\n\nreturn (\n  {myComponent(foo)}\n);\n```\n\n#### References\n\n##### Articles & blog posts\n\n*   Sonar - [Stop nesting ternaries in JavaScript](https://www.sonarsource.com/blog/stop-nesting-ternaries-javascript/)"},{"id":"javascript:S7721","title":"Functions should be moved to the highest possible scope","description":"#### Why is this an issue?\n\nWhen functions are defined in nested scopes unnecessarily, it creates several problems:\n\n**Performance Impact**: Functions defined inside other functions are recreated every time the outer function runs. This wastes memory and processing time, especially in frequently called code.\n\n**Engine Optimization**: JavaScript engines like V8 have optimization limits. Functions in nested scopes are harder to optimize, which can slow down your application.\n\n**Code Readability**: Functions at higher scopes are easier to find and understand. When a function doesn’t depend on its surrounding context, placing it at the top level makes the code structure clearer.\n\n**Memory Usage**: Each function instance takes up memory. Creating the same function repeatedly in nested scopes increases memory consumption unnecessarily.\n\nThe rule identifies functions that capture no variables from their enclosing scope, meaning they can be safely moved to a higher level without changing their behavior.\n\n##### What is the potential impact?\n\nMoving functions to appropriate scopes improves application performance by reducing function recreation overhead and enabling better JavaScript engine optimizations. It also enhances code maintainability by making function dependencies clearer and reducing memory usage in frequently executed code paths.\n\n##### How to fix?\n\nMove the function declaration to the module level when it doesn’t capture any variables from the enclosing scope.\n\n##### Non-compliant code example\n\n```\nexport function doFoo(foo) {\n\t// Does not capture anything from the scope\n\tfunction doBar(bar) { // Noncompliant\n\t\treturn bar === 'bar';\n\t}\n\n\treturn doBar;\n}\n```\n\n##### Compliant code example\n\n```\nfunction doBar(bar) {\n\treturn bar === 'bar';\n}\n\nexport function doFoo(foo) {\n\treturn doBar;\n}\n```\n\n##### Documentation\n\n*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [consistent-function-scoping](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/consistent-function-scoping.md)\n*   JavaScript Function Hoisting - [MDN documentation on JavaScript hoisting behavior](https://developer.mozilla.org/en-US/docs/Glossary/Hoisting)\n\n##### Standards\n\n*   ESLint: prefer-const - [Related ESLint rule for variable declaration optimization](https://eslint.org/docs/latest/rules/prefer-const)\n\n#### Overview\n\nThis is an issue when a function is defined in a nested scope but doesn’t use any variables from that scope, meaning it could be moved to a higher scope."}]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"default","branch":null,"snapshot":{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"resources/canvas/agendo-work-session/proposals.mjs","version":1,"retrievedAt":"2026-12-16T06:07:37.459Z","analysisBranch":"main","analyzedAt":"2026-12-16T06:04:37.000Z","findings":[{"id":"9ae43767-1910-47ab-86bb-93a679a6629d","rule":"javascript:S3358","severity":"MAJOR","message":"Extract this nested ternary operation into an independent statement.","path":"resources/canvas/agendo-work-session/proposals.mjs","resolved":true,"returned":true},{"id":"bb4debf2-e8a8-4919-a0f5-d1b61c1ec4fe","rule":"javascript:S7721","severity":"MAJOR","message":"Move function 'updateState' to the outer scope.","path":"resources/canvas/agendo-work-session/proposals.mjs","resolved":true,"returned":true},{"id":"c09aae16-f7aa-4f79-b5de-3bc9c943bd75","rule":"javascript:S7721","severity":"MAJOR","message":"Move function 'findPendingChanges' to the outer scope.","path":"resources/canvas/agendo-work-session/proposals.mjs","resolved":true,"returned":true}],"rules":[{"id":"javascript:S3358","title":"Ternary operators should not be nested","description":"#### Why is this an issue?\n\nNested ternaries are hard to read and can make the order of operations complex to understand.\n\n```\nfunction getReadableStatus(job) {\n  return job.isRunning() ? \"Running\" : job.hasErrors() ? \"Failed\" : \"Succeeded \";  // Noncompliant\n}\n```\n\nInstead, use another line to express the nested operation in a separate statement.\n\n```\nfunction getReadableStatus(job) {\n  if (job.isRunning()) {\n    return \"Running\";\n  }\n  return job.hasErrors() ? \"Failed\" : \"Succeeded\";\n}\n```\n\n##### Exceptions\n\nThis rule does not apply in JSX expressions to support conditional rendering and conditional attributes as long as the nesting happens in separate JSX expression containers, i.e. JSX elements embedding JavaScript code, as shown below:\n\n```\nreturn (\n\u003c\u003e\n  {isLoading ? (\n    \u003cLoader active /\u003e\n  ) : (\n    \u003cPanel label={isEditing ? 'Open' : 'Not open'}\u003e\n      \u003ca\u003e{isEditing ? 'Close now' : 'Start now'}\u003c/a\u003e\n      \u003cCheckbox onClick={!saving ? setSaving(saving =\u003e !saving) : null} /\u003e\n    \u003c/Panel\u003e\n  )}\n\u003c/\u003e\n);\n```\n\nIf you have nested ternaries in the same JSX expression container, refactor your logic into a separate function like that:\n\n```\nfunction myComponent(condition) {\n  if (condition \u003c 0) {\n    return '\u003cDownSign\u003eit is negative\u003c/DownSign\u003e';\n  } else if (condition \u003e 0) {\n    return '\u003cUpSign\u003eit is positive\u003c/UpSign\u003e';\n  } else {\n    return '\u003cBarSign\u003eit is zero\u003c/BarSign\u003e';\n  }\n}\n\nreturn (\n  {myComponent(foo)}\n);\n```\n\n#### References\n\n##### Articles & blog posts\n\n*   Sonar - [Stop nesting ternaries in JavaScript](https://www.sonarsource.com/blog/stop-nesting-ternaries-javascript/)"},{"id":"javascript:S7721","title":"Functions should be moved to the highest possible scope","description":"#### Why is this an issue?\n\nWhen functions are defined in nested scopes unnecessarily, it creates several problems:\n\n**Performance Impact**: Functions defined inside other functions are recreated every time the outer function runs. This wastes memory and processing time, especially in frequently called code.\n\n**Engine Optimization**: JavaScript engines like V8 have optimization limits. Functions in nested scopes are harder to optimize, which can slow down your application.\n\n**Code Readability**: Functions at higher scopes are easier to find and understand. When a function doesn’t depend on its surrounding context, placing it at the top level makes the code structure clearer.\n\n**Memory Usage**: Each function instance takes up memory. Creating the same function repeatedly in nested scopes increases memory consumption unnecessarily.\n\nThe rule identifies functions that capture no variables from their enclosing scope, meaning they can be safely moved to a higher level without changing their behavior.\n\n##### What is the potential impact?\n\nMoving functions to appropriate scopes improves application performance by reducing function recreation overhead and enabling better JavaScript engine optimizations. It also enhances code maintainability by making function dependencies clearer and reducing memory usage in frequently executed code paths.\n\n##### How to fix?\n\nMove the function declaration to the module level when it doesn’t capture any variables from the enclosing scope.\n\n##### Non-compliant code example\n\n```\nexport function doFoo(foo) {\n\t// Does not capture anything from the scope\n\tfunction doBar(bar) { // Noncompliant\n\t\treturn bar === 'bar';\n\t}\n\n\treturn doBar;\n}\n```\n\n##### Compliant code example\n\n```\nfunction doBar(bar) {\n\treturn bar === 'bar';\n}\n\nexport function doFoo(foo) {\n\treturn doBar;\n}\n```\n\n##### Documentation\n\n*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [consistent-function-scoping](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/consistent-function-scoping.md)\n*   JavaScript Function Hoisting - [MDN documentation on JavaScript hoisting behavior](https://developer.mozilla.org/en-US/docs/Glossary/Hoisting)\n\n##### Standards\n\n*   ESLint: prefer-const - [Related ESLint rule for variable declaration optimization](https://eslint.org/docs/latest/rules/prefer-const)\n\n#### Overview\n\nThis is an issue when a function is defined in a nested scope but doesn’t use any variables from that scope, meaning it could be moved to a higher scope."}]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [x] [9ae43767-1910-47ab-86bb-93a679a6629d] `javascript:S3358` — Extract this nested ternary operation into an independent statement. (resources/canvas/agendo-work-session/proposals.mjs)
- [x] [bb4debf2-e8a8-4919-a0f5-d1b61c1ec4fe] `javascript:S7721` — Move function 'updateState' to the outer scope. (resources/canvas/agendo-work-session/proposals.mjs)
- [x] [c09aae16-f7aa-4f79-b5de-3bc9c943bd75] `javascript:S7721` — Move function 'findPendingChanges' to the outer scope. (resources/canvas/agendo-work-session/proposals.mjs)

### End Findings

- [x] Scan findings are resolved and cleared by the latest scanner results
- [x] Verify changes with local tests


## Work Log

### 2026-12-16T06:07:37.459Z - Scanner import

Scanner findings: 3 resolved, 0 open, 0 unknown. Status changed to completed.

### 2026-12-16T05:06:05.688Z - Scanner import

Scanner findings: 0 resolved, 3 open, 0 unknown.



### 2026-12-16T05:48:50.382Z

Moved updateState and findPendingChanges to module scope and replaced the nested state ternary with explicit branching. Proposal and proposal HTTP tests pass (70/70); node --check and git diff --check pass. Scanner finding criteria and scan-clearance criterion remain unmet pending a fresh scan.

req:sq033-extract-state-and-selection-helpers-20261216


## Resume Context

**Current state:** Extracted updateState and findPendingChanges to module scope, and replaced nested ternary with explicit state selection. Proposal store and HTTP tests pass (70/70); syntax and whitespace checks pass. All scanner finding and scan-clearance criteria remain unmet until fresh SonarQube results confirm resolution.

**Next step:** Move to p3 todo work after p2 items are addressed; reconcile criteria only against fresh full-project scan evidence.

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-16T06:07:37.459Z. Scanner findings: 3 resolved, 0 open, 0 unknown.
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->

