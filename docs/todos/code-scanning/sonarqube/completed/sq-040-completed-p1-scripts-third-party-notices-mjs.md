---
status: completed
priority: p1
issue_id: "sq-040"
tags: [code-scanning, sonarqube]
dependencies: []
scan_identity: 0dc651dd84029bf0e2779a8638411b664777efdbe11e7f360d2206390416b583
scan_source: sonarqube
scan_scope: "sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351"
scan_grouping: file
scan_target: "scripts/third-party-notices.mjs"
scan_refreshed_at: "2026-12-31T01:03:27.035Z"
scan_analysis_branch: "main"
scan_analyzed_at: "2026-12-31T01:00:51.000Z"
scan_review_required: false
---

# scripts/third-party-notices.mjs

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-31T01:03:27.035Z

**Branch:** main

**Latest analysis reported by SonarQube:** 2026-12-31T01:00:51.000Z

5 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### File: scripts/third-party-notices.mjs | Line: not reported

**Rule:** javascript:S3358

**Problem:** Extract this nested ternary operation into an independent statement.

**Severity:** MAJOR

[View finding 2f2df633-d079-4d76-a094-2d0e97ad53e9](sonarqube-issue://open?key=2f2df633-d079-4d76-a094-2d0e97ad53e9&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: scripts/third-party-notices.mjs | Line: not reported

**Rule:** javascript:S7786

**Problem:** \`new Error()\` is too unspecific for a type check. Use \`new TypeError()\` instead.

**Severity:** MINOR

[View finding 2f943331-0462-4ced-bd20-3ab9c2f29c79](sonarqube-issue://open?key=2f943331-0462-4ced-bd20-3ab9c2f29c79&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: scripts/third-party-notices.mjs | Line: not reported

**Rule:** javascript:S3735

**Problem:** Remove this use of the "void" operator.

**Severity:** CRITICAL

[View finding 340d5264-25ce-4413-89f7-75023db75e61](sonarqube-issue://open?key=340d5264-25ce-4413-89f7-75023db75e61&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: scripts/third-party-notices.mjs | Line: not reported

**Rule:** javascript:S3735

**Problem:** Remove this use of the "void" operator.

**Severity:** CRITICAL

[View finding 38f482b9-c955-492b-a8ac-b295407b5c1d](sonarqube-issue://open?key=38f482b9-c955-492b-a8ac-b295407b5c1d&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: scripts/third-party-notices.mjs | Line: not reported

**Rule:** javascript:S7765

**Problem:** Use \`.includes()\` instead of \`.some()\` when checking value existence.

**Severity:** MINOR

[View finding a9691dd2-b096-4ec2-9a80-27cc7b1bfd12](sonarqube-issue://open?key=a9691dd2-b096-4ec2-9a80-27cc7b1bfd12&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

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

### Rule: "void" should not be used

**Rule ID:** javascript:S3735

#### References

##### Documentation

*   MDN web docs - [`void` operator](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/void)
*   MDN web docs - [`undefined`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/undefined)
*   MDN web docs - [IIFE (Immediately Invoked Function Expression)](https://developer.mozilla.org/en-US/docs/Glossary/IIFE)

#### Why is this an issue?

The `void` operator evaluates its argument and always returns `undefined`. `void` allows using any expression where an `undefined` is expected. However, using `void` makes code more difficult to understand, as the intent is often unclear.

```
if (parameter === void 42) { // Noncompliant
   // ...
}
doSomethingElse(void doSomething()); // Noncompliant
```

Instead of using `void` to get the `undefined` value, use the `undefined` global property. In ECMAScript5 and newer environments, `undefined` cannot be reassigned. In other cases, remove the `void` operator to avoid confusion for maintainers.

```
if (parameter === undefined) {
   // ...
}
doSomething();
doSomethingElse();
```

##### Exceptions

*   `void 0` (or the equivalent `void(0)`) is allowed as it was a conventional way to obtain the `undefined` value in environments before ECMAScript 5.

```
if (parameter === void 0) {
   // ...
}
```

*   `void` is allowed with immediately invoked function expressions.

```
void function() {
   // ...
}();
```

*   `void` is allowed with Promise-like objects to mark a promise as intentionally not awaited, as advised by [@typescript-eslint/no-floating-promises](https://github.com/typescript-eslint/typescript-eslint/blob/main/packages/eslint-plugin/docs/rules/no-floating-promises.mdx).

```
const runPromise = () => Promise.resolve();
void runPromise();
```

### Rule: Existence checks should use ".includes()" instead of ".indexOf()" or ".lastIndexOf()"

**Rule ID:** javascript:S7765

#### Why is this an issue?

Using `.indexOf()` or `.lastIndexOf()` with comparison operators like `!== -1` or `>= 0` to check if an element exists is less readable and semantic than using `.includes()`. The intent is not immediately clear - you need to understand that `-1` means "not found" and remember the comparison logic.

The `.includes()` method was specifically designed for existence checks. It clearly expresses the intent: "does this array/string include this element?" This makes code more readable and self-documenting.

Similarly, using `Array#some()` for simple equality checks is overkill. The `some()` method is designed for complex conditions and predicates. When you only need to check if an element exists, `.includes()` is more appropriate and can be more performant since it doesn’t need to execute a callback function.

Using the right method for the right purpose makes code more maintainable and easier to understand for other developers.

##### What is the potential impact?

This issue affects code readability and maintainability. While it doesn’t cause runtime errors, it makes code harder to understand and review. Using inappropriate methods can also have minor performance implications, as `.indexOf()` returns an index that gets discarded, and `Array#some()` executes callback functions unnecessarily.

##### How to fix?

Replace `.indexOf()` comparisons with `.includes()`. Instead of checking if the index is not -1 or greater than -1, directly use `.includes()` to check existence.

##### Non-compliant code example

```
if (array.indexOf('foo') !== -1) { // Noncompliant
  // element found
}

if (string.lastIndexOf('bar') >= 0) { // Noncompliant
  // element found
}
```

##### Compliant code example

```
if (array.includes('foo')) {
  // element found
}

if (string.includes('bar')) {
  // element found
}
```

##### Documentation

*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [prefer-includes](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/prefer-includes.md)
*   MDN - Array.prototype.includes() - [Official documentation for the Array includes() method](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/includes)
*   MDN - String.prototype.includes() - [Official documentation for the String includes() method](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/includes)
*   MDN - Array.prototype.some() - [Official documentation for the Array some() method](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/some)

#### Overview

This rule raises an issue when `.indexOf()` or `.lastIndexOf()` are used with comparison operators to check element existence, or when `Array#some()` is used for simple equality checks that could be replaced with `.includes()`.

### Rule: Generic "Error" should be "TypeError" when thrown after type checking

**Rule ID:** javascript:S7786

#### Why is this an issue?

JavaScript provides specific error types for different kinds of problems. When you’re checking types and throwing errors based on those checks, using a generic `Error` is less precise than using `TypeError`.

`TypeError` is the standard JavaScript error type specifically designed for situations where a value is not of the expected type. Using the correct error type makes your code more semantically accurate and helps other developers (and tools) understand what went wrong.

When you use `TypeError` instead of `Error` for type-related issues, you provide better context about the nature of the problem. This makes debugging easier and follows JavaScript best practices for error handling.

The rule recognizes common type checking patterns including:

*   `typeof` operator checks
*   `instanceof` operator checks
*   Built-in type checking methods like `Array.isArray()`, `Number.isNaN()`, `Number.isInteger()`
*   Type checking methods from popular libraries like Underscore, Lodash, and jQuery

##### What is the potential impact?

Using generic `Error` instead of `TypeError` for type-related issues reduces code clarity and makes debugging more difficult. It also goes against JavaScript conventions and best practices for error handling.

##### How to fix?

Replace `Error` with `TypeError` when throwing after type checking conditions. The error message can remain the same.

##### Non-compliant code example

```
if (Array.isArray(foo) === false) {
	throw new Error('Array expected'); // Noncompliant
}
```

##### Compliant code example

```
if (Array.isArray(foo) === false) {
	throw new TypeError('Array expected');
}
```

##### Documentation

*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [prefer-type-error](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/prefer-type-error.md)
*   MDN - TypeError - [Official documentation for JavaScript TypeError](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/TypeError)
*   MDN - Error Types - [Overview of different JavaScript error types and when to use them](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error#error_types)
*   JavaScript Type Checking - [Documentation for the typeof operator and type checking in JavaScript](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/typeof)

##### Standards

*   ECMAScript 2017 - TypeError - [ECMAScript specification for TypeError usage](https://tc39.es/ecma262/#sec-native-error-types-used-in-this-standard-typeerror)

#### Overview

This rule raises an issue when a generic `Error` is thrown immediately after an if-statement that performs type checking operations.

<!-- agendo:scan-snapshot
{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"scripts/third-party-notices.mjs","version":1,"retrievedAt":"2026-12-31T01:03:27.035Z","analysisBranch":"main","analyzedAt":"2026-12-31T01:00:51.000Z","findings":[{"id":"2f2df633-d079-4d76-a094-2d0e97ad53e9","rule":"javascript:S3358","severity":"MAJOR","message":"Extract this nested ternary operation into an independent statement.","path":"scripts/third-party-notices.mjs","resolved":true,"returned":true},{"id":"2f943331-0462-4ced-bd20-3ab9c2f29c79","rule":"javascript:S7786","severity":"MINOR","message":"`new Error()` is too unspecific for a type check. Use `new TypeError()` instead.","path":"scripts/third-party-notices.mjs","resolved":true,"returned":true},{"id":"340d5264-25ce-4413-89f7-75023db75e61","rule":"javascript:S3735","severity":"CRITICAL","message":"Remove this use of the \"void\" operator.","path":"scripts/third-party-notices.mjs","resolved":true,"returned":true},{"id":"38f482b9-c955-492b-a8ac-b295407b5c1d","rule":"javascript:S3735","severity":"CRITICAL","message":"Remove this use of the \"void\" operator.","path":"scripts/third-party-notices.mjs","resolved":true,"returned":true},{"id":"a9691dd2-b096-4ec2-9a80-27cc7b1bfd12","rule":"javascript:S7765","severity":"MINOR","message":"Use `.includes()` instead of `.some()` when checking value existence.","path":"scripts/third-party-notices.mjs","resolved":true,"returned":true}],"rules":[{"id":"javascript:S3358","title":"Ternary operators should not be nested","description":"#### Why is this an issue?\n\nNested ternaries are hard to read and can make the order of operations complex to understand.\n\n```\nfunction getReadableStatus(job) {\n  return job.isRunning() ? \"Running\" : job.hasErrors() ? \"Failed\" : \"Succeeded \";  // Noncompliant\n}\n```\n\nInstead, use another line to express the nested operation in a separate statement.\n\n```\nfunction getReadableStatus(job) {\n  if (job.isRunning()) {\n    return \"Running\";\n  }\n  return job.hasErrors() ? \"Failed\" : \"Succeeded\";\n}\n```\n\n##### Exceptions\n\nThis rule does not apply in JSX expressions to support conditional rendering and conditional attributes as long as the nesting happens in separate JSX expression containers, i.e. JSX elements embedding JavaScript code, as shown below:\n\n```\nreturn (\n\u003c>\n  {isLoading ? (\n    \u003cLoader active />\n  ) : (\n    \u003cPanel label={isEditing ? 'Open' : 'Not open'}>\n      \u003ca>{isEditing ? 'Close now' : 'Start now'}\u003c/a>\n      \u003cCheckbox onClick={!saving ? setSaving(saving => !saving) : null} />\n    \u003c/Panel>\n  )}\n\u003c/>\n);\n```\n\nIf you have nested ternaries in the same JSX expression container, refactor your logic into a separate function like that:\n\n```\nfunction myComponent(condition) {\n  if (condition \u003c 0) {\n    return '\u003cDownSign>it is negative\u003c/DownSign>';\n  } else if (condition > 0) {\n    return '\u003cUpSign>it is positive\u003c/UpSign>';\n  } else {\n    return '\u003cBarSign>it is zero\u003c/BarSign>';\n  }\n}\n\nreturn (\n  {myComponent(foo)}\n);\n```\n\n#### References\n\n##### Articles & blog posts\n\n*   Sonar - [Stop nesting ternaries in JavaScript](https://www.sonarsource.com/blog/stop-nesting-ternaries-javascript/)"},{"id":"javascript:S3735","title":"\"void\" should not be used","description":"#### References\n\n##### Documentation\n\n*   MDN web docs - [`void` operator](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/void)\n*   MDN web docs - [`undefined`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/undefined)\n*   MDN web docs - [IIFE (Immediately Invoked Function Expression)](https://developer.mozilla.org/en-US/docs/Glossary/IIFE)\n\n#### Why is this an issue?\n\nThe `void` operator evaluates its argument and always returns `undefined`. `void` allows using any expression where an `undefined` is expected. However, using `void` makes code more difficult to understand, as the intent is often unclear.\n\n```\nif (parameter === void 42) { // Noncompliant\n   // ...\n}\ndoSomethingElse(void doSomething()); // Noncompliant\n```\n\nInstead of using `void` to get the `undefined` value, use the `undefined` global property. In ECMAScript5 and newer environments, `undefined` cannot be reassigned. In other cases, remove the `void` operator to avoid confusion for maintainers.\n\n```\nif (parameter === undefined) {\n   // ...\n}\ndoSomething();\ndoSomethingElse();\n```\n\n##### Exceptions\n\n*   `void 0` (or the equivalent `void(0)`) is allowed as it was a conventional way to obtain the `undefined` value in environments before ECMAScript 5.\n\n```\nif (parameter === void 0) {\n   // ...\n}\n```\n\n*   `void` is allowed with immediately invoked function expressions.\n\n```\nvoid function() {\n   // ...\n}();\n```\n\n*   `void` is allowed with Promise-like objects to mark a promise as intentionally not awaited, as advised by [@typescript-eslint/no-floating-promises](https://github.com/typescript-eslint/typescript-eslint/blob/main/packages/eslint-plugin/docs/rules/no-floating-promises.mdx).\n\n```\nconst runPromise = () => Promise.resolve();\nvoid runPromise();\n```"},{"id":"javascript:S7765","title":"Existence checks should use \".includes()\" instead of \".indexOf()\" or \".lastIndexOf()\"","description":"#### Why is this an issue?\n\nUsing `.indexOf()` or `.lastIndexOf()` with comparison operators like `!== -1` or `>= 0` to check if an element exists is less readable and semantic than using `.includes()`. The intent is not immediately clear - you need to understand that `-1` means \"not found\" and remember the comparison logic.\n\nThe `.includes()` method was specifically designed for existence checks. It clearly expresses the intent: \"does this array/string include this element?\" This makes code more readable and self-documenting.\n\nSimilarly, using `Array#some()` for simple equality checks is overkill. The `some()` method is designed for complex conditions and predicates. When you only need to check if an element exists, `.includes()` is more appropriate and can be more performant since it doesn’t need to execute a callback function.\n\nUsing the right method for the right purpose makes code more maintainable and easier to understand for other developers.\n\n##### What is the potential impact?\n\nThis issue affects code readability and maintainability. While it doesn’t cause runtime errors, it makes code harder to understand and review. Using inappropriate methods can also have minor performance implications, as `.indexOf()` returns an index that gets discarded, and `Array#some()` executes callback functions unnecessarily.\n\n##### How to fix?\n\nReplace `.indexOf()` comparisons with `.includes()`. Instead of checking if the index is not -1 or greater than -1, directly use `.includes()` to check existence.\n\n##### Non-compliant code example\n\n```\nif (array.indexOf('foo') !== -1) { // Noncompliant\n  // element found\n}\n\nif (string.lastIndexOf('bar') >= 0) { // Noncompliant\n  // element found\n}\n```\n\n##### Compliant code example\n\n```\nif (array.includes('foo')) {\n  // element found\n}\n\nif (string.includes('bar')) {\n  // element found\n}\n```\n\n##### Documentation\n\n*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [prefer-includes](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/prefer-includes.md)\n*   MDN - Array.prototype.includes() - [Official documentation for the Array includes() method](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/includes)\n*   MDN - String.prototype.includes() - [Official documentation for the String includes() method](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/includes)\n*   MDN - Array.prototype.some() - [Official documentation for the Array some() method](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/some)\n\n#### Overview\n\nThis rule raises an issue when `.indexOf()` or `.lastIndexOf()` are used with comparison operators to check element existence, or when `Array#some()` is used for simple equality checks that could be replaced with `.includes()`."},{"id":"javascript:S7786","title":"Generic \"Error\" should be \"TypeError\" when thrown after type checking","description":"#### Why is this an issue?\n\nJavaScript provides specific error types for different kinds of problems. When you’re checking types and throwing errors based on those checks, using a generic `Error` is less precise than using `TypeError`.\n\n`TypeError` is the standard JavaScript error type specifically designed for situations where a value is not of the expected type. Using the correct error type makes your code more semantically accurate and helps other developers (and tools) understand what went wrong.\n\nWhen you use `TypeError` instead of `Error` for type-related issues, you provide better context about the nature of the problem. This makes debugging easier and follows JavaScript best practices for error handling.\n\nThe rule recognizes common type checking patterns including:\n\n*   `typeof` operator checks\n*   `instanceof` operator checks\n*   Built-in type checking methods like `Array.isArray()`, `Number.isNaN()`, `Number.isInteger()`\n*   Type checking methods from popular libraries like Underscore, Lodash, and jQuery\n\n##### What is the potential impact?\n\nUsing generic `Error` instead of `TypeError` for type-related issues reduces code clarity and makes debugging more difficult. It also goes against JavaScript conventions and best practices for error handling.\n\n##### How to fix?\n\nReplace `Error` with `TypeError` when throwing after type checking conditions. The error message can remain the same.\n\n##### Non-compliant code example\n\n```\nif (Array.isArray(foo) === false) {\n\tthrow new Error('Array expected'); // Noncompliant\n}\n```\n\n##### Compliant code example\n\n```\nif (Array.isArray(foo) === false) {\n\tthrow new TypeError('Array expected');\n}\n```\n\n##### Documentation\n\n*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [prefer-type-error](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/prefer-type-error.md)\n*   MDN - TypeError - [Official documentation for JavaScript TypeError](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/TypeError)\n*   MDN - Error Types - [Overview of different JavaScript error types and when to use them](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error#error_types)\n*   JavaScript Type Checking - [Documentation for the typeof operator and type checking in JavaScript](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/typeof)\n\n##### Standards\n\n*   ECMAScript 2017 - TypeError - [ECMAScript specification for TypeError usage](https://tc39.es/ecma262/#sec-native-error-types-used-in-this-standard-typeerror)\n\n#### Overview\n\nThis rule raises an issue when a generic `Error` is thrown immediately after an if-statement that performs type checking operations."}]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"default","branch":null,"snapshot":{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"scripts/third-party-notices.mjs","version":1,"retrievedAt":"2026-12-31T01:03:27.035Z","analysisBranch":"main","analyzedAt":"2026-12-31T01:00:51.000Z","findings":[{"id":"2f2df633-d079-4d76-a094-2d0e97ad53e9","rule":"javascript:S3358","severity":"MAJOR","message":"Extract this nested ternary operation into an independent statement.","path":"scripts/third-party-notices.mjs","resolved":true,"returned":true},{"id":"2f943331-0462-4ced-bd20-3ab9c2f29c79","rule":"javascript:S7786","severity":"MINOR","message":"`new Error()` is too unspecific for a type check. Use `new TypeError()` instead.","path":"scripts/third-party-notices.mjs","resolved":true,"returned":true},{"id":"340d5264-25ce-4413-89f7-75023db75e61","rule":"javascript:S3735","severity":"CRITICAL","message":"Remove this use of the \"void\" operator.","path":"scripts/third-party-notices.mjs","resolved":true,"returned":true},{"id":"38f482b9-c955-492b-a8ac-b295407b5c1d","rule":"javascript:S3735","severity":"CRITICAL","message":"Remove this use of the \"void\" operator.","path":"scripts/third-party-notices.mjs","resolved":true,"returned":true},{"id":"a9691dd2-b096-4ec2-9a80-27cc7b1bfd12","rule":"javascript:S7765","severity":"MINOR","message":"Use `.includes()` instead of `.some()` when checking value existence.","path":"scripts/third-party-notices.mjs","resolved":true,"returned":true}],"rules":[{"id":"javascript:S3358","title":"Ternary operators should not be nested","description":"#### Why is this an issue?\n\nNested ternaries are hard to read and can make the order of operations complex to understand.\n\n```\nfunction getReadableStatus(job) {\n  return job.isRunning() ? \"Running\" : job.hasErrors() ? \"Failed\" : \"Succeeded \";  // Noncompliant\n}\n```\n\nInstead, use another line to express the nested operation in a separate statement.\n\n```\nfunction getReadableStatus(job) {\n  if (job.isRunning()) {\n    return \"Running\";\n  }\n  return job.hasErrors() ? \"Failed\" : \"Succeeded\";\n}\n```\n\n##### Exceptions\n\nThis rule does not apply in JSX expressions to support conditional rendering and conditional attributes as long as the nesting happens in separate JSX expression containers, i.e. JSX elements embedding JavaScript code, as shown below:\n\n```\nreturn (\n\u003c\u003e\n  {isLoading ? (\n    \u003cLoader active /\u003e\n  ) : (\n    \u003cPanel label={isEditing ? 'Open' : 'Not open'}\u003e\n      \u003ca\u003e{isEditing ? 'Close now' : 'Start now'}\u003c/a\u003e\n      \u003cCheckbox onClick={!saving ? setSaving(saving =\u003e !saving) : null} /\u003e\n    \u003c/Panel\u003e\n  )}\n\u003c/\u003e\n);\n```\n\nIf you have nested ternaries in the same JSX expression container, refactor your logic into a separate function like that:\n\n```\nfunction myComponent(condition) {\n  if (condition \u003c 0) {\n    return '\u003cDownSign\u003eit is negative\u003c/DownSign\u003e';\n  } else if (condition \u003e 0) {\n    return '\u003cUpSign\u003eit is positive\u003c/UpSign\u003e';\n  } else {\n    return '\u003cBarSign\u003eit is zero\u003c/BarSign\u003e';\n  }\n}\n\nreturn (\n  {myComponent(foo)}\n);\n```\n\n#### References\n\n##### Articles & blog posts\n\n*   Sonar - [Stop nesting ternaries in JavaScript](https://www.sonarsource.com/blog/stop-nesting-ternaries-javascript/)"},{"id":"javascript:S3735","title":"\"void\" should not be used","description":"#### References\n\n##### Documentation\n\n*   MDN web docs - [`void` operator](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/void)\n*   MDN web docs - [`undefined`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/undefined)\n*   MDN web docs - [IIFE (Immediately Invoked Function Expression)](https://developer.mozilla.org/en-US/docs/Glossary/IIFE)\n\n#### Why is this an issue?\n\nThe `void` operator evaluates its argument and always returns `undefined`. `void` allows using any expression where an `undefined` is expected. However, using `void` makes code more difficult to understand, as the intent is often unclear.\n\n```\nif (parameter === void 42) { // Noncompliant\n   // ...\n}\ndoSomethingElse(void doSomething()); // Noncompliant\n```\n\nInstead of using `void` to get the `undefined` value, use the `undefined` global property. In ECMAScript5 and newer environments, `undefined` cannot be reassigned. In other cases, remove the `void` operator to avoid confusion for maintainers.\n\n```\nif (parameter === undefined) {\n   // ...\n}\ndoSomething();\ndoSomethingElse();\n```\n\n##### Exceptions\n\n*   `void 0` (or the equivalent `void(0)`) is allowed as it was a conventional way to obtain the `undefined` value in environments before ECMAScript 5.\n\n```\nif (parameter === void 0) {\n   // ...\n}\n```\n\n*   `void` is allowed with immediately invoked function expressions.\n\n```\nvoid function() {\n   // ...\n}();\n```\n\n*   `void` is allowed with Promise-like objects to mark a promise as intentionally not awaited, as advised by [@typescript-eslint/no-floating-promises](https://github.com/typescript-eslint/typescript-eslint/blob/main/packages/eslint-plugin/docs/rules/no-floating-promises.mdx).\n\n```\nconst runPromise = () =\u003e Promise.resolve();\nvoid runPromise();\n```"},{"id":"javascript:S7765","title":"Existence checks should use \".includes()\" instead of \".indexOf()\" or \".lastIndexOf()\"","description":"#### Why is this an issue?\n\nUsing `.indexOf()` or `.lastIndexOf()` with comparison operators like `!== -1` or `\u003e= 0` to check if an element exists is less readable and semantic than using `.includes()`. The intent is not immediately clear - you need to understand that `-1` means \"not found\" and remember the comparison logic.\n\nThe `.includes()` method was specifically designed for existence checks. It clearly expresses the intent: \"does this array/string include this element?\" This makes code more readable and self-documenting.\n\nSimilarly, using `Array#some()` for simple equality checks is overkill. The `some()` method is designed for complex conditions and predicates. When you only need to check if an element exists, `.includes()` is more appropriate and can be more performant since it doesn’t need to execute a callback function.\n\nUsing the right method for the right purpose makes code more maintainable and easier to understand for other developers.\n\n##### What is the potential impact?\n\nThis issue affects code readability and maintainability. While it doesn’t cause runtime errors, it makes code harder to understand and review. Using inappropriate methods can also have minor performance implications, as `.indexOf()` returns an index that gets discarded, and `Array#some()` executes callback functions unnecessarily.\n\n##### How to fix?\n\nReplace `.indexOf()` comparisons with `.includes()`. Instead of checking if the index is not -1 or greater than -1, directly use `.includes()` to check existence.\n\n##### Non-compliant code example\n\n```\nif (array.indexOf('foo') !== -1) { // Noncompliant\n  // element found\n}\n\nif (string.lastIndexOf('bar') \u003e= 0) { // Noncompliant\n  // element found\n}\n```\n\n##### Compliant code example\n\n```\nif (array.includes('foo')) {\n  // element found\n}\n\nif (string.includes('bar')) {\n  // element found\n}\n```\n\n##### Documentation\n\n*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [prefer-includes](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/prefer-includes.md)\n*   MDN - Array.prototype.includes() - [Official documentation for the Array includes() method](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/includes)\n*   MDN - String.prototype.includes() - [Official documentation for the String includes() method](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/includes)\n*   MDN - Array.prototype.some() - [Official documentation for the Array some() method](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/some)\n\n#### Overview\n\nThis rule raises an issue when `.indexOf()` or `.lastIndexOf()` are used with comparison operators to check element existence, or when `Array#some()` is used for simple equality checks that could be replaced with `.includes()`."},{"id":"javascript:S7786","title":"Generic \"Error\" should be \"TypeError\" when thrown after type checking","description":"#### Why is this an issue?\n\nJavaScript provides specific error types for different kinds of problems. When you’re checking types and throwing errors based on those checks, using a generic `Error` is less precise than using `TypeError`.\n\n`TypeError` is the standard JavaScript error type specifically designed for situations where a value is not of the expected type. Using the correct error type makes your code more semantically accurate and helps other developers (and tools) understand what went wrong.\n\nWhen you use `TypeError` instead of `Error` for type-related issues, you provide better context about the nature of the problem. This makes debugging easier and follows JavaScript best practices for error handling.\n\nThe rule recognizes common type checking patterns including:\n\n*   `typeof` operator checks\n*   `instanceof` operator checks\n*   Built-in type checking methods like `Array.isArray()`, `Number.isNaN()`, `Number.isInteger()`\n*   Type checking methods from popular libraries like Underscore, Lodash, and jQuery\n\n##### What is the potential impact?\n\nUsing generic `Error` instead of `TypeError` for type-related issues reduces code clarity and makes debugging more difficult. It also goes against JavaScript conventions and best practices for error handling.\n\n##### How to fix?\n\nReplace `Error` with `TypeError` when throwing after type checking conditions. The error message can remain the same.\n\n##### Non-compliant code example\n\n```\nif (Array.isArray(foo) === false) {\n\tthrow new Error('Array expected'); // Noncompliant\n}\n```\n\n##### Compliant code example\n\n```\nif (Array.isArray(foo) === false) {\n\tthrow new TypeError('Array expected');\n}\n```\n\n##### Documentation\n\n*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [prefer-type-error](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/prefer-type-error.md)\n*   MDN - TypeError - [Official documentation for JavaScript TypeError](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/TypeError)\n*   MDN - Error Types - [Overview of different JavaScript error types and when to use them](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error#error_types)\n*   JavaScript Type Checking - [Documentation for the typeof operator and type checking in JavaScript](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/typeof)\n\n##### Standards\n\n*   ECMAScript 2017 - TypeError - [ECMAScript specification for TypeError usage](https://tc39.es/ecma262/#sec-native-error-types-used-in-this-standard-typeerror)\n\n#### Overview\n\nThis rule raises an issue when a generic `Error` is thrown immediately after an if-statement that performs type checking operations."}]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [x] [2f2df633-d079-4d76-a094-2d0e97ad53e9] `javascript:S3358` — Extract this nested ternary operation into an independent statement. (scripts/third-party-notices.mjs)
- [x] [2f943331-0462-4ced-bd20-3ab9c2f29c79] `javascript:S7786` — \`new Error()\` is too unspecific for a type check. Use \`new TypeError()\` instead. (scripts/third-party-notices.mjs)
- [x] [340d5264-25ce-4413-89f7-75023db75e61] `javascript:S3735` — Remove this use of the "void" operator. (scripts/third-party-notices.mjs)
- [x] [38f482b9-c955-492b-a8ac-b295407b5c1d] `javascript:S3735` — Remove this use of the "void" operator. (scripts/third-party-notices.mjs)
- [x] [a9691dd2-b096-4ec2-9a80-27cc7b1bfd12] `javascript:S7765` — Use \`.includes()\` instead of \`.some()\` when checking value existence. (scripts/third-party-notices.mjs)

### End Findings

- [x] Scan findings are resolved and cleared by the latest scanner results
- [ ] Verify changes with local tests


## Work Log

### 2026-12-31T01:03:27.035Z - Scanner import

Scanner findings: 5 resolved, 0 open, 0 unknown. Status changed to completed.

### 2026-12-31T00:30:12.153Z - Scanner import

Scanner findings: 0 resolved, 5 open, 0 unknown.


## Resume Context

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-31T01:03:27.035Z. Scanner findings: 5 resolved, 0 open, 0 unknown.
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->

