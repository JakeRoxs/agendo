---
status: completed
priority: p2
issue_id: "sq-013"
tags: [code-scanning, sonarqube]
dependencies: []
scan_identity: e22e54ac7b930d89a31211c26aafbf33a3413f368189d6ff21277a08dc30162d
scan_source: sonarqube
scan_scope: "sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351"
scan_grouping: file
scan_target: "src/todos/scanningSnapshot.ts"
scan_refreshed_at: "2026-12-23T00:04:57.332Z"
scan_analysis_branch: "main"
scan_analyzed_at: "2026-12-23T00:01:39.000Z"
scan_review_required: false
---

# SonarQube: src/todos/scanningSnapshot.ts

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-23T00:04:57.332Z

**Branch:** main

**Latest analysis reported by SonarQube:** 2026-12-23T00:01:39.000Z

3 reported; 5 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### File: src/todos/scanningSnapshot.ts | Line: not reported

**Rule:** typescript:S7780

**Problem:** \`String.raw\` should be used to avoid escaping \`\\\`.

**Severity:** MINOR

**Observation:** Cleared because it was absent from the latest successful result.

[View finding 0a17673f-50d3-4195-aa55-eecb4ba361c4](sonarqube-issue://open?key=0a17673f-50d3-4195-aa55-eecb4ba361c4&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: src/todos/scanningSnapshot.ts | Line: not reported

**Rule:** typescript:S7780

**Problem:** \`String.raw\` should be used to avoid escaping \`\\\`.

**Severity:** MINOR

**Observation:** Cleared because it was absent from the latest successful result.

[View finding 0f39c783-4bd2-4837-b345-9838932a828d](sonarqube-issue://open?key=0f39c783-4bd2-4837-b345-9838932a828d&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: src/todos/scanningSnapshot.ts | Line: not reported

**Rule:** typescript:S5869

**Problem:** Remove duplicates in this character class.

**Severity:** MAJOR

[View finding 1be41e3f-076b-4701-b181-d62ff9e4a2b9](sonarqube-issue://open?key=1be41e3f-076b-4701-b181-d62ff9e4a2b9&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: src/todos/scanningSnapshot.ts | Line: not reported

**Rule:** typescript:S7773

**Problem:** Prefer \`Number.NaN\` over \`NaN\`.

**Severity:** MINOR

[View finding 2874f247-5e65-4716-80b6-25eb3e985a75](sonarqube-issue://open?key=2874f247-5e65-4716-80b6-25eb3e985a75&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: src/todos/scanningSnapshot.ts | Line: not reported

**Rule:** typescript:S6582

**Problem:** Prefer using an optional chain expression instead, as it's more concise and easier to read.

**Severity:** MINOR

[View finding 7349666e-9633-4280-863f-e915e81c89ee](sonarqube-issue://open?key=7349666e-9633-4280-863f-e915e81c89ee&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: src/todos/scanningSnapshot.ts | Line: not reported

**Rule:** typescript:S4043

**Problem:** Move this array "sort" operation to a separate statement or replace it with "toSorted".

**Severity:** MAJOR

**Observation:** Cleared because it was absent from the latest successful result.

[View finding 88b14c12-d87d-4d59-9645-9fd01fb7088a](sonarqube-issue://open?key=88b14c12-d87d-4d59-9645-9fd01fb7088a&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: src/todos/scanningSnapshot.ts | Line: not reported

**Rule:** typescript:S3358

**Problem:** Extract this nested ternary operation into an independent statement.

**Severity:** MAJOR

**Observation:** Cleared because it was absent from the latest successful result.

[View finding ab6ce604-bca3-4e66-95d3-a2f227dee3a5](sonarqube-issue://open?key=ab6ce604-bca3-4e66-95d3-a2f227dee3a5&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: src/todos/scanningSnapshot.ts | Line: not reported

**Rule:** typescript:S3358

**Problem:** Extract this nested ternary operation into an independent statement.

**Severity:** MAJOR

**Observation:** Cleared because it was absent from the latest successful result.

[View finding f24885ec-af19-426d-b3ca-4e51ff7deb8f](sonarqube-issue://open?key=f24885ec-af19-426d-b3ca-4e51ff7deb8f&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

### Rule: Ternary operators should not be nested

**Rule ID:** typescript:S3358

#### References

##### Articles & blog posts

*   Sonar - [Stop nesting ternaries in JavaScript](https://www.sonarsource.com/blog/stop-nesting-ternaries-javascript/)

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

### Rule: Array-mutating methods should not be used misleadingly

**Rule ID:** typescript:S4043

#### Why is this an issue?

In JavaScript, some `Array` methods do not mutate the existing array that the method was called on, but instead return a new array. Other methods mutate the array, and their return value differs depending on the method.

`reverse` and `sort` are mutating methods and, in addition, return the altered version. This rule raises an issue when the return values of these methods are assigned, which could lead maintainers to overlook the fact that the original array has been modified.

```
const reversed = a.reverse(); // Noncompliant: mutating method, no need to assign return value
const sorted = b.sort(); // Noncompliant: mutating method, no need to assign return value
```

Remove the assignment, so that the intent of mutating the original array is clear.

```
a.reverse();
b.sort();
```

Or use non-mutating alternatives `toReversed` and `toSorted`.

```
const reversed = a.toReversed();
const sorted = b.toSorted();
```

Alternatively, change a mutating method into a non-mutating alternative using the spread syntax (`…​`).

```
const reversed = [...a].reverse();
const sorted = [...b].sort();
```

Or `slice()` to create a copy first.

```
const reversed = a.slice().reverse();
const sorted = b.slice().sort();
```

#### References

##### Documentation

*   MDN web docs - [Array copying methods and mutating methods](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array#copying_methods_and_mutating_methods)
*   MDN web docs - [Array.prototype.reverse()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reverse)
*   MDN web docs - [Array.prototype.sort()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort)
*   MDN web docs - [Array.prototype.toReversed()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toReversed)
*   MDN web docs - [Array.prototype.toSorted()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted)
*   MDN web docs - [Spread syntax (`...`)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Spread_syntax)
*   MDN web docs - [Array.prototype.slice()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/slice)

### Rule: Character classes in regular expressions should not contain the same character twice

**Rule ID:** typescript:S5869

#### References

##### Documentation

*   MDN web docs - [Character classes](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions/Character_classes)
*   MDN web docs - [Character class escape](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Regular_expressions/Character_class_escape)

#### How to fix it

Remove the extra character, character range, or character class escape.

##### Noncompliant code example

```
/[0-99]/ // Noncompliant, this won't actually match strings with two digits
/[0-9.-_]/ // Noncompliant, .-_ is a range that already contains 0-9 (as well as various other characters such as capital letters)
/[a-z0-9\d]/ // Noncompliant, \d matches a digit and is equivalent to [0-9]
```

##### Compliant solution

```
/[0-9]{1,2}/
/[0-9.\-_]/
/[a-z\d]/
```

#### Why is this an issue?

Character classes in regular expressions are a convenient way to match one of several possible characters by listing the allowed characters or ranges of characters. If the same character is listed twice in the same character class or if the character class contains overlapping ranges, this has no effect.

Thus duplicate characters in a character class are either a simple oversight or a sign that a range in the character class matches more than is intended or that the author misunderstood how character classes work and wanted to match more than one character. A common example of the latter mistake is trying to use a range like `[0-99]` to match numbers of up to two digits, when in fact it is equivalent to `[0-9]`. Another common cause is forgetting to escape the `-` character, creating an unintended range that overlaps with other characters in the character class.

Character ranges can also create duplicates when used with character class escapes. These are a type of escape sequence used in regular expressions to represent a specific set of characters. They are denoted by a backslash followed by a specific letter, such as `\d` for digits, `\w` for word characters, or `\s` for whitespace characters. For example, the character class escape `\d` is equivalent to the character range `[0-9]`, and the escape `\w` is equivalent to `[a-zA-Z0-9_]`.

### Rule: Optional chaining should be preferred

**Rule ID:** typescript:S6582

#### How to fix it

Replace with `?.` optional chaining the logical expression that checks for `null`/`undefined` before accessing the property of an object, the element of an array, or calling a function.

##### Noncompliant code example

```
function foo(obj, arr, fn) {
    if (obj && obj.value) {}
    if (arr && arr[0])    {}
    if (fn && fn(42))     {}
}
```

##### Compliant solution

```
function foo(obj, arr, fn) {
    if (obj?.value) {}
    if (arr?.[0])   {}
    if (fn?.(42))   {}
}
```

#### Why is this an issue?

Optional chaining allows to safely access nested properties or methods of an object without having to check for the existence of each intermediate property manually. It provides a concise and safe way to access nested properties or methods without having to write complex and error-prone `null`/`undefined` checks.

This rule flags logical operations that can be safely replaced with the `?.` optional chaining operator.

#### References

##### Documentation

*   [typescript-eslint](https://typescript-eslint.io/) - Rule [prefer-optional-chain](https://github.com/typescript-eslint/typescript-eslint/blob/main/packages/eslint-plugin/docs/rules/prefer-optional-chain.mdx)
*   MDN web docs - [Optional chaining](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Optional_chaining)

### Rule: Number static methods and properties should be preferred over global equivalents

**Rule ID:** typescript:S7773

#### Why is this an issue?

ECMAScript 2015 introduced static methods and properties on the `Number` constructor to replace several global functions and values. Using these `Number` equivalents provides several benefits:

**Consistency and Organization**: All number-related utilities are grouped under the `Number` namespace, making the code more organized and easier to understand.

**Reduced Global Namespace Pollution**: By using `Number` methods instead of globals, you help keep the global namespace cleaner and reduce the risk of naming conflicts.

**Improved Behavior**: Some `Number` methods have better behavior than their global counterparts:

*   `Number.isNaN()` only returns `true` for actual `NaN` values, while global `isNaN()` coerces non-numbers to numbers first, leading to unexpected results
*   `Number.isFinite()` only returns `true` for finite numbers, while global `isFinite()` coerces non-numbers first

**Modern JavaScript Standards**: Using `Number` methods aligns with modern JavaScript practices and demonstrates familiarity with ES2015+ features.

The global functions still exist for backward compatibility, but the `Number` equivalents are the recommended approach in modern JavaScript development.

##### What is the potential impact?

Using global functions instead of `Number` methods can lead to:

*   **Unexpected behavior**: Global `isNaN()` and `isFinite()` perform type coercion, which can cause bugs when checking non-number values
*   **Code inconsistency**: Mixing global and `Number` methods makes the codebase less uniform
*   **Maintainability issues**: Code that doesn’t follow modern standards may be harder for other developers to understand and maintain

##### How to fix?

Replace global parsing functions with their Number equivalents. The behavior is identical, but the Number methods are more explicit and organized.

##### Non-compliant code example

```
const num1 = parseInt('42', 10); // Noncompliant
const num2 = parseFloat('3.14'); // Noncompliant
```

##### Compliant code example

```
const num1 = Number.parseInt('42', 10);
const num2 = Number.parseFloat('3.14');
```

##### Documentation

*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [prefer-number-properties](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/prefer-number-properties.md)
*   Number.parseInt() - MDN - [Documentation for Number.parseInt() method](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/parseInt)
*   Number.parseFloat() - MDN - [Documentation for Number.parseFloat() method](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/parseFloat)
*   Number.isNaN() - MDN - [Documentation for Number.isNaN() method and its differences from global isNaN()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/isNaN)
*   Number.isFinite() - MDN - [Documentation for Number.isFinite() method and its differences from global isFinite()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/isFinite)

#### Overview

This rule raises an issue when global functions like `parseInt()`, `parseFloat()`, `isNaN()`, `isFinite()` or global values like `NaN`, `Infinity` are used instead of their `Number` constructor equivalents.

### Rule: String literals with escaped backslashes should use \`String.raw\` template literals

**Rule ID:** typescript:S7780

#### Overview

An issue is raised when a string literal contains escaped backslashes (`\\`) that could be simplified using `String.raw` template literals.

#### Why is this an issue?

String literals with escaped backslashes can be difficult to read and maintain. Each backslash character must be escaped with another backslash, creating sequences like `\\` that are hard to interpret at a glance.

This problem is particularly common when working with:

*   File paths on Windows systems
*   Regular expression patterns
*   LaTeX or other markup that uses backslashes
*   Any string content that naturally contains backslash characters

The `String.raw` template literal provides a cleaner alternative. It treats backslashes literally without requiring escaping, making the code more readable and less error-prone. The intent becomes clearer, and there’s less chance of accidentally missing or adding extra backslashes during maintenance.

##### What is the potential impact?

Using escaped backslashes instead of `String.raw` reduces code readability and increases the likelihood of errors when maintaining string literals. While this doesn’t cause runtime issues, it makes the codebase harder to understand and modify correctly.

##### How to fix?

Replace string literals containing escaped backslashes with `String.raw` template literals. The backslashes inside the template literal don’t need to be escaped.

##### Non-compliant code example

```
const filePath = "C:\\Users\\Documents\\file.txt"; // Noncompliant
```

##### Compliant code example

```
const filePath = String.raw`C:\Users\Documents\file.txt`;
```

##### Documentation

*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [prefer-string-raw](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/prefer-string-raw.md)
*   String.raw - MDN Web Docs - [Official documentation for the String.raw template literal tag](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/raw)
*   Template literals - MDN Web Docs - [Comprehensive guide to template literals in JavaScript](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Template_literals)

<!-- agendo:scan-snapshot
{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"src/todos/scanningSnapshot.ts","version":1,"retrievedAt":"2026-12-23T00:04:57.332Z","analysisBranch":"main","analyzedAt":"2026-12-23T00:01:39.000Z","findings":[{"id":"0a17673f-50d3-4195-aa55-eecb4ba361c4","rule":"typescript:S7780","severity":"MINOR","message":"`String.raw` should be used to avoid escaping `\\`.","path":"src/todos/scanningSnapshot.ts","returned":false},{"id":"0f39c783-4bd2-4837-b345-9838932a828d","rule":"typescript:S7780","severity":"MINOR","message":"`String.raw` should be used to avoid escaping `\\`.","path":"src/todos/scanningSnapshot.ts","returned":false},{"id":"1be41e3f-076b-4701-b181-d62ff9e4a2b9","rule":"typescript:S5869","severity":"MAJOR","message":"Remove duplicates in this character class.","path":"src/todos/scanningSnapshot.ts","resolved":true,"returned":true},{"id":"2874f247-5e65-4716-80b6-25eb3e985a75","rule":"typescript:S7773","severity":"MINOR","message":"Prefer `Number.NaN` over `NaN`.","path":"src/todos/scanningSnapshot.ts","resolved":true,"returned":true},{"id":"7349666e-9633-4280-863f-e915e81c89ee","rule":"typescript:S6582","severity":"MINOR","message":"Prefer using an optional chain expression instead, as it's more concise and easier to read.","path":"src/todos/scanningSnapshot.ts","resolved":true,"returned":true},{"id":"88b14c12-d87d-4d59-9645-9fd01fb7088a","rule":"typescript:S4043","severity":"MAJOR","message":"Move this array \"sort\" operation to a separate statement or replace it with \"toSorted\".","path":"src/todos/scanningSnapshot.ts","returned":false},{"id":"ab6ce604-bca3-4e66-95d3-a2f227dee3a5","rule":"typescript:S3358","severity":"MAJOR","message":"Extract this nested ternary operation into an independent statement.","path":"src/todos/scanningSnapshot.ts","returned":false},{"id":"f24885ec-af19-426d-b3ca-4e51ff7deb8f","rule":"typescript:S3358","severity":"MAJOR","message":"Extract this nested ternary operation into an independent statement.","path":"src/todos/scanningSnapshot.ts","returned":false}],"rules":[{"id":"typescript:S3358","title":"Ternary operators should not be nested","description":"#### References\n\n##### Articles & blog posts\n\n*   Sonar - [Stop nesting ternaries in JavaScript](https://www.sonarsource.com/blog/stop-nesting-ternaries-javascript/)\n\n#### Why is this an issue?\n\nNested ternaries are hard to read and can make the order of operations complex to understand.\n\n```\nfunction getReadableStatus(job) {\n  return job.isRunning() ? \"Running\" : job.hasErrors() ? \"Failed\" : \"Succeeded \";  // Noncompliant\n}\n```\n\nInstead, use another line to express the nested operation in a separate statement.\n\n```\nfunction getReadableStatus(job) {\n  if (job.isRunning()) {\n    return \"Running\";\n  }\n  return job.hasErrors() ? \"Failed\" : \"Succeeded\";\n}\n```\n\n##### Exceptions\n\nThis rule does not apply in JSX expressions to support conditional rendering and conditional attributes as long as the nesting happens in separate JSX expression containers, i.e. JSX elements embedding JavaScript code, as shown below:\n\n```\nreturn (\n\u003c>\n  {isLoading ? (\n    \u003cLoader active />\n  ) : (\n    \u003cPanel label={isEditing ? 'Open' : 'Not open'}>\n      \u003ca>{isEditing ? 'Close now' : 'Start now'}\u003c/a>\n      \u003cCheckbox onClick={!saving ? setSaving(saving => !saving) : null} />\n    \u003c/Panel>\n  )}\n\u003c/>\n);\n```\n\nIf you have nested ternaries in the same JSX expression container, refactor your logic into a separate function like that:\n\n```\nfunction myComponent(condition) {\n  if (condition \u003c 0) {\n    return '\u003cDownSign>it is negative\u003c/DownSign>';\n  } else if (condition > 0) {\n    return '\u003cUpSign>it is positive\u003c/UpSign>';\n  } else {\n    return '\u003cBarSign>it is zero\u003c/BarSign>';\n  }\n}\n\nreturn (\n  {myComponent(foo)}\n);\n```"},{"id":"typescript:S4043","title":"Array-mutating methods should not be used misleadingly","description":"#### Why is this an issue?\n\nIn JavaScript, some `Array` methods do not mutate the existing array that the method was called on, but instead return a new array. Other methods mutate the array, and their return value differs depending on the method.\n\n`reverse` and `sort` are mutating methods and, in addition, return the altered version. This rule raises an issue when the return values of these methods are assigned, which could lead maintainers to overlook the fact that the original array has been modified.\n\n```\nconst reversed = a.reverse(); // Noncompliant: mutating method, no need to assign return value\nconst sorted = b.sort(); // Noncompliant: mutating method, no need to assign return value\n```\n\nRemove the assignment, so that the intent of mutating the original array is clear.\n\n```\na.reverse();\nb.sort();\n```\n\nOr use non-mutating alternatives `toReversed` and `toSorted`.\n\n```\nconst reversed = a.toReversed();\nconst sorted = b.toSorted();\n```\n\nAlternatively, change a mutating method into a non-mutating alternative using the spread syntax (`…​`).\n\n```\nconst reversed = [...a].reverse();\nconst sorted = [...b].sort();\n```\n\nOr `slice()` to create a copy first.\n\n```\nconst reversed = a.slice().reverse();\nconst sorted = b.slice().sort();\n```\n\n#### References\n\n##### Documentation\n\n*   MDN web docs - [Array copying methods and mutating methods](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array#copying_methods_and_mutating_methods)\n*   MDN web docs - [Array.prototype.reverse()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reverse)\n*   MDN web docs - [Array.prototype.sort()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort)\n*   MDN web docs - [Array.prototype.toReversed()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toReversed)\n*   MDN web docs - [Array.prototype.toSorted()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted)\n*   MDN web docs - [Spread syntax (`...`)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Spread_syntax)\n*   MDN web docs - [Array.prototype.slice()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/slice)"},{"id":"typescript:S5869","title":"Character classes in regular expressions should not contain the same character twice","description":"#### References\n\n##### Documentation\n\n*   MDN web docs - [Character classes](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions/Character_classes)\n*   MDN web docs - [Character class escape](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Regular_expressions/Character_class_escape)\n\n#### How to fix it\n\nRemove the extra character, character range, or character class escape.\n\n##### Noncompliant code example\n\n```\n/[0-99]/ // Noncompliant, this won't actually match strings with two digits\n/[0-9.-_]/ // Noncompliant, .-_ is a range that already contains 0-9 (as well as various other characters such as capital letters)\n/[a-z0-9\\d]/ // Noncompliant, \\d matches a digit and is equivalent to [0-9]\n```\n\n##### Compliant solution\n\n```\n/[0-9]{1,2}/\n/[0-9.\\-_]/\n/[a-z\\d]/\n```\n\n#### Why is this an issue?\n\nCharacter classes in regular expressions are a convenient way to match one of several possible characters by listing the allowed characters or ranges of characters. If the same character is listed twice in the same character class or if the character class contains overlapping ranges, this has no effect.\n\nThus duplicate characters in a character class are either a simple oversight or a sign that a range in the character class matches more than is intended or that the author misunderstood how character classes work and wanted to match more than one character. A common example of the latter mistake is trying to use a range like `[0-99]` to match numbers of up to two digits, when in fact it is equivalent to `[0-9]`. Another common cause is forgetting to escape the `-` character, creating an unintended range that overlaps with other characters in the character class.\n\nCharacter ranges can also create duplicates when used with character class escapes. These are a type of escape sequence used in regular expressions to represent a specific set of characters. They are denoted by a backslash followed by a specific letter, such as `\\d` for digits, `\\w` for word characters, or `\\s` for whitespace characters. For example, the character class escape `\\d` is equivalent to the character range `[0-9]`, and the escape `\\w` is equivalent to `[a-zA-Z0-9_]`."},{"id":"typescript:S6582","title":"Optional chaining should be preferred","description":"#### How to fix it\n\nReplace with `?.` optional chaining the logical expression that checks for `null`/`undefined` before accessing the property of an object, the element of an array, or calling a function.\n\n##### Noncompliant code example\n\n```\nfunction foo(obj, arr, fn) {\n    if (obj && obj.value) {}\n    if (arr && arr[0])    {}\n    if (fn && fn(42))     {}\n}\n```\n\n##### Compliant solution\n\n```\nfunction foo(obj, arr, fn) {\n    if (obj?.value) {}\n    if (arr?.[0])   {}\n    if (fn?.(42))   {}\n}\n```\n\n#### Why is this an issue?\n\nOptional chaining allows to safely access nested properties or methods of an object without having to check for the existence of each intermediate property manually. It provides a concise and safe way to access nested properties or methods without having to write complex and error-prone `null`/`undefined` checks.\n\nThis rule flags logical operations that can be safely replaced with the `?.` optional chaining operator.\n\n#### References\n\n##### Documentation\n\n*   [typescript-eslint](https://typescript-eslint.io/) - Rule [prefer-optional-chain](https://github.com/typescript-eslint/typescript-eslint/blob/main/packages/eslint-plugin/docs/rules/prefer-optional-chain.mdx)\n*   MDN web docs - [Optional chaining](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Optional_chaining)"},{"id":"typescript:S7773","title":"Number static methods and properties should be preferred over global equivalents","description":"#### Why is this an issue?\n\nECMAScript 2015 introduced static methods and properties on the `Number` constructor to replace several global functions and values. Using these `Number` equivalents provides several benefits:\n\n**Consistency and Organization**: All number-related utilities are grouped under the `Number` namespace, making the code more organized and easier to understand.\n\n**Reduced Global Namespace Pollution**: By using `Number` methods instead of globals, you help keep the global namespace cleaner and reduce the risk of naming conflicts.\n\n**Improved Behavior**: Some `Number` methods have better behavior than their global counterparts:\n\n*   `Number.isNaN()` only returns `true` for actual `NaN` values, while global `isNaN()` coerces non-numbers to numbers first, leading to unexpected results\n*   `Number.isFinite()` only returns `true` for finite numbers, while global `isFinite()` coerces non-numbers first\n\n**Modern JavaScript Standards**: Using `Number` methods aligns with modern JavaScript practices and demonstrates familiarity with ES2015+ features.\n\nThe global functions still exist for backward compatibility, but the `Number` equivalents are the recommended approach in modern JavaScript development.\n\n##### What is the potential impact?\n\nUsing global functions instead of `Number` methods can lead to:\n\n*   **Unexpected behavior**: Global `isNaN()` and `isFinite()` perform type coercion, which can cause bugs when checking non-number values\n*   **Code inconsistency**: Mixing global and `Number` methods makes the codebase less uniform\n*   **Maintainability issues**: Code that doesn’t follow modern standards may be harder for other developers to understand and maintain\n\n##### How to fix?\n\nReplace global parsing functions with their Number equivalents. The behavior is identical, but the Number methods are more explicit and organized.\n\n##### Non-compliant code example\n\n```\nconst num1 = parseInt('42', 10); // Noncompliant\nconst num2 = parseFloat('3.14'); // Noncompliant\n```\n\n##### Compliant code example\n\n```\nconst num1 = Number.parseInt('42', 10);\nconst num2 = Number.parseFloat('3.14');\n```\n\n##### Documentation\n\n*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [prefer-number-properties](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/prefer-number-properties.md)\n*   Number.parseInt() - MDN - [Documentation for Number.parseInt() method](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/parseInt)\n*   Number.parseFloat() - MDN - [Documentation for Number.parseFloat() method](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/parseFloat)\n*   Number.isNaN() - MDN - [Documentation for Number.isNaN() method and its differences from global isNaN()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/isNaN)\n*   Number.isFinite() - MDN - [Documentation for Number.isFinite() method and its differences from global isFinite()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/isFinite)\n\n#### Overview\n\nThis rule raises an issue when global functions like `parseInt()`, `parseFloat()`, `isNaN()`, `isFinite()` or global values like `NaN`, `Infinity` are used instead of their `Number` constructor equivalents."},{"id":"typescript:S7780","title":"String literals with escaped backslashes should use `String.raw` template literals","description":"#### Overview\n\nAn issue is raised when a string literal contains escaped backslashes (`\\\\`) that could be simplified using `String.raw` template literals.\n\n#### Why is this an issue?\n\nString literals with escaped backslashes can be difficult to read and maintain. Each backslash character must be escaped with another backslash, creating sequences like `\\\\` that are hard to interpret at a glance.\n\nThis problem is particularly common when working with:\n\n*   File paths on Windows systems\n*   Regular expression patterns\n*   LaTeX or other markup that uses backslashes\n*   Any string content that naturally contains backslash characters\n\nThe `String.raw` template literal provides a cleaner alternative. It treats backslashes literally without requiring escaping, making the code more readable and less error-prone. The intent becomes clearer, and there’s less chance of accidentally missing or adding extra backslashes during maintenance.\n\n##### What is the potential impact?\n\nUsing escaped backslashes instead of `String.raw` reduces code readability and increases the likelihood of errors when maintaining string literals. While this doesn’t cause runtime issues, it makes the codebase harder to understand and modify correctly.\n\n##### How to fix?\n\nReplace string literals containing escaped backslashes with `String.raw` template literals. The backslashes inside the template literal don’t need to be escaped.\n\n##### Non-compliant code example\n\n```\nconst filePath = \"C:\\\\Users\\\\Documents\\\\file.txt\"; // Noncompliant\n```\n\n##### Compliant code example\n\n```\nconst filePath = String.raw`C:\\Users\\Documents\\file.txt`;\n```\n\n##### Documentation\n\n*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [prefer-string-raw](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/prefer-string-raw.md)\n*   String.raw - MDN Web Docs - [Official documentation for the String.raw template literal tag](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/raw)\n*   Template literals - MDN Web Docs - [Comprehensive guide to template literals in JavaScript](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Template_literals)"}],"clearedIds":["0a17673f-50d3-4195-aa55-eecb4ba361c4","0f39c783-4bd2-4837-b345-9838932a828d","88b14c12-d87d-4d59-9645-9fd01fb7088a","ab6ce604-bca3-4e66-95d3-a2f227dee3a5","f24885ec-af19-426d-b3ca-4e51ff7deb8f"]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"default","branch":null,"snapshot":{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"src/todos/scanningSnapshot.ts","version":1,"retrievedAt":"2026-12-23T00:04:57.332Z","analysisBranch":"main","analyzedAt":"2026-12-23T00:01:39.000Z","findings":[{"id":"0a17673f-50d3-4195-aa55-eecb4ba361c4","rule":"typescript:S7780","severity":"MINOR","message":"`String.raw` should be used to avoid escaping `\\`.","path":"src/todos/scanningSnapshot.ts","returned":false},{"id":"0f39c783-4bd2-4837-b345-9838932a828d","rule":"typescript:S7780","severity":"MINOR","message":"`String.raw` should be used to avoid escaping `\\`.","path":"src/todos/scanningSnapshot.ts","returned":false},{"id":"1be41e3f-076b-4701-b181-d62ff9e4a2b9","rule":"typescript:S5869","severity":"MAJOR","message":"Remove duplicates in this character class.","path":"src/todos/scanningSnapshot.ts","resolved":true,"returned":true},{"id":"2874f247-5e65-4716-80b6-25eb3e985a75","rule":"typescript:S7773","severity":"MINOR","message":"Prefer `Number.NaN` over `NaN`.","path":"src/todos/scanningSnapshot.ts","resolved":true,"returned":true},{"id":"7349666e-9633-4280-863f-e915e81c89ee","rule":"typescript:S6582","severity":"MINOR","message":"Prefer using an optional chain expression instead, as it's more concise and easier to read.","path":"src/todos/scanningSnapshot.ts","resolved":true,"returned":true},{"id":"88b14c12-d87d-4d59-9645-9fd01fb7088a","rule":"typescript:S4043","severity":"MAJOR","message":"Move this array \"sort\" operation to a separate statement or replace it with \"toSorted\".","path":"src/todos/scanningSnapshot.ts","returned":false},{"id":"ab6ce604-bca3-4e66-95d3-a2f227dee3a5","rule":"typescript:S3358","severity":"MAJOR","message":"Extract this nested ternary operation into an independent statement.","path":"src/todos/scanningSnapshot.ts","returned":false},{"id":"f24885ec-af19-426d-b3ca-4e51ff7deb8f","rule":"typescript:S3358","severity":"MAJOR","message":"Extract this nested ternary operation into an independent statement.","path":"src/todos/scanningSnapshot.ts","returned":false}],"rules":[{"id":"typescript:S3358","title":"Ternary operators should not be nested","description":"#### References\n\n##### Articles & blog posts\n\n*   Sonar - [Stop nesting ternaries in JavaScript](https://www.sonarsource.com/blog/stop-nesting-ternaries-javascript/)\n\n#### Why is this an issue?\n\nNested ternaries are hard to read and can make the order of operations complex to understand.\n\n```\nfunction getReadableStatus(job) {\n  return job.isRunning() ? \"Running\" : job.hasErrors() ? \"Failed\" : \"Succeeded \";  // Noncompliant\n}\n```\n\nInstead, use another line to express the nested operation in a separate statement.\n\n```\nfunction getReadableStatus(job) {\n  if (job.isRunning()) {\n    return \"Running\";\n  }\n  return job.hasErrors() ? \"Failed\" : \"Succeeded\";\n}\n```\n\n##### Exceptions\n\nThis rule does not apply in JSX expressions to support conditional rendering and conditional attributes as long as the nesting happens in separate JSX expression containers, i.e. JSX elements embedding JavaScript code, as shown below:\n\n```\nreturn (\n\u003c\u003e\n  {isLoading ? (\n    \u003cLoader active /\u003e\n  ) : (\n    \u003cPanel label={isEditing ? 'Open' : 'Not open'}\u003e\n      \u003ca\u003e{isEditing ? 'Close now' : 'Start now'}\u003c/a\u003e\n      \u003cCheckbox onClick={!saving ? setSaving(saving =\u003e !saving) : null} /\u003e\n    \u003c/Panel\u003e\n  )}\n\u003c/\u003e\n);\n```\n\nIf you have nested ternaries in the same JSX expression container, refactor your logic into a separate function like that:\n\n```\nfunction myComponent(condition) {\n  if (condition \u003c 0) {\n    return '\u003cDownSign\u003eit is negative\u003c/DownSign\u003e';\n  } else if (condition \u003e 0) {\n    return '\u003cUpSign\u003eit is positive\u003c/UpSign\u003e';\n  } else {\n    return '\u003cBarSign\u003eit is zero\u003c/BarSign\u003e';\n  }\n}\n\nreturn (\n  {myComponent(foo)}\n);\n```"},{"id":"typescript:S4043","title":"Array-mutating methods should not be used misleadingly","description":"#### Why is this an issue?\n\nIn JavaScript, some `Array` methods do not mutate the existing array that the method was called on, but instead return a new array. Other methods mutate the array, and their return value differs depending on the method.\n\n`reverse` and `sort` are mutating methods and, in addition, return the altered version. This rule raises an issue when the return values of these methods are assigned, which could lead maintainers to overlook the fact that the original array has been modified.\n\n```\nconst reversed = a.reverse(); // Noncompliant: mutating method, no need to assign return value\nconst sorted = b.sort(); // Noncompliant: mutating method, no need to assign return value\n```\n\nRemove the assignment, so that the intent of mutating the original array is clear.\n\n```\na.reverse();\nb.sort();\n```\n\nOr use non-mutating alternatives `toReversed` and `toSorted`.\n\n```\nconst reversed = a.toReversed();\nconst sorted = b.toSorted();\n```\n\nAlternatively, change a mutating method into a non-mutating alternative using the spread syntax (`…​`).\n\n```\nconst reversed = [...a].reverse();\nconst sorted = [...b].sort();\n```\n\nOr `slice()` to create a copy first.\n\n```\nconst reversed = a.slice().reverse();\nconst sorted = b.slice().sort();\n```\n\n#### References\n\n##### Documentation\n\n*   MDN web docs - [Array copying methods and mutating methods](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array#copying_methods_and_mutating_methods)\n*   MDN web docs - [Array.prototype.reverse()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reverse)\n*   MDN web docs - [Array.prototype.sort()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort)\n*   MDN web docs - [Array.prototype.toReversed()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toReversed)\n*   MDN web docs - [Array.prototype.toSorted()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted)\n*   MDN web docs - [Spread syntax (`...`)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Spread_syntax)\n*   MDN web docs - [Array.prototype.slice()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/slice)"},{"id":"typescript:S5869","title":"Character classes in regular expressions should not contain the same character twice","description":"#### References\n\n##### Documentation\n\n*   MDN web docs - [Character classes](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions/Character_classes)\n*   MDN web docs - [Character class escape](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Regular_expressions/Character_class_escape)\n\n#### How to fix it\n\nRemove the extra character, character range, or character class escape.\n\n##### Noncompliant code example\n\n```\n/[0-99]/ // Noncompliant, this won't actually match strings with two digits\n/[0-9.-_]/ // Noncompliant, .-_ is a range that already contains 0-9 (as well as various other characters such as capital letters)\n/[a-z0-9\\d]/ // Noncompliant, \\d matches a digit and is equivalent to [0-9]\n```\n\n##### Compliant solution\n\n```\n/[0-9]{1,2}/\n/[0-9.\\-_]/\n/[a-z\\d]/\n```\n\n#### Why is this an issue?\n\nCharacter classes in regular expressions are a convenient way to match one of several possible characters by listing the allowed characters or ranges of characters. If the same character is listed twice in the same character class or if the character class contains overlapping ranges, this has no effect.\n\nThus duplicate characters in a character class are either a simple oversight or a sign that a range in the character class matches more than is intended or that the author misunderstood how character classes work and wanted to match more than one character. A common example of the latter mistake is trying to use a range like `[0-99]` to match numbers of up to two digits, when in fact it is equivalent to `[0-9]`. Another common cause is forgetting to escape the `-` character, creating an unintended range that overlaps with other characters in the character class.\n\nCharacter ranges can also create duplicates when used with character class escapes. These are a type of escape sequence used in regular expressions to represent a specific set of characters. They are denoted by a backslash followed by a specific letter, such as `\\d` for digits, `\\w` for word characters, or `\\s` for whitespace characters. For example, the character class escape `\\d` is equivalent to the character range `[0-9]`, and the escape `\\w` is equivalent to `[a-zA-Z0-9_]`."},{"id":"typescript:S6582","title":"Optional chaining should be preferred","description":"#### How to fix it\n\nReplace with `?.` optional chaining the logical expression that checks for `null`/`undefined` before accessing the property of an object, the element of an array, or calling a function.\n\n##### Noncompliant code example\n\n```\nfunction foo(obj, arr, fn) {\n    if (obj && obj.value) {}\n    if (arr && arr[0])    {}\n    if (fn && fn(42))     {}\n}\n```\n\n##### Compliant solution\n\n```\nfunction foo(obj, arr, fn) {\n    if (obj?.value) {}\n    if (arr?.[0])   {}\n    if (fn?.(42))   {}\n}\n```\n\n#### Why is this an issue?\n\nOptional chaining allows to safely access nested properties or methods of an object without having to check for the existence of each intermediate property manually. It provides a concise and safe way to access nested properties or methods without having to write complex and error-prone `null`/`undefined` checks.\n\nThis rule flags logical operations that can be safely replaced with the `?.` optional chaining operator.\n\n#### References\n\n##### Documentation\n\n*   [typescript-eslint](https://typescript-eslint.io/) - Rule [prefer-optional-chain](https://github.com/typescript-eslint/typescript-eslint/blob/main/packages/eslint-plugin/docs/rules/prefer-optional-chain.mdx)\n*   MDN web docs - [Optional chaining](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Optional_chaining)"},{"id":"typescript:S7773","title":"Number static methods and properties should be preferred over global equivalents","description":"#### Why is this an issue?\n\nECMAScript 2015 introduced static methods and properties on the `Number` constructor to replace several global functions and values. Using these `Number` equivalents provides several benefits:\n\n**Consistency and Organization**: All number-related utilities are grouped under the `Number` namespace, making the code more organized and easier to understand.\n\n**Reduced Global Namespace Pollution**: By using `Number` methods instead of globals, you help keep the global namespace cleaner and reduce the risk of naming conflicts.\n\n**Improved Behavior**: Some `Number` methods have better behavior than their global counterparts:\n\n*   `Number.isNaN()` only returns `true` for actual `NaN` values, while global `isNaN()` coerces non-numbers to numbers first, leading to unexpected results\n*   `Number.isFinite()` only returns `true` for finite numbers, while global `isFinite()` coerces non-numbers first\n\n**Modern JavaScript Standards**: Using `Number` methods aligns with modern JavaScript practices and demonstrates familiarity with ES2015+ features.\n\nThe global functions still exist for backward compatibility, but the `Number` equivalents are the recommended approach in modern JavaScript development.\n\n##### What is the potential impact?\n\nUsing global functions instead of `Number` methods can lead to:\n\n*   **Unexpected behavior**: Global `isNaN()` and `isFinite()` perform type coercion, which can cause bugs when checking non-number values\n*   **Code inconsistency**: Mixing global and `Number` methods makes the codebase less uniform\n*   **Maintainability issues**: Code that doesn’t follow modern standards may be harder for other developers to understand and maintain\n\n##### How to fix?\n\nReplace global parsing functions with their Number equivalents. The behavior is identical, but the Number methods are more explicit and organized.\n\n##### Non-compliant code example\n\n```\nconst num1 = parseInt('42', 10); // Noncompliant\nconst num2 = parseFloat('3.14'); // Noncompliant\n```\n\n##### Compliant code example\n\n```\nconst num1 = Number.parseInt('42', 10);\nconst num2 = Number.parseFloat('3.14');\n```\n\n##### Documentation\n\n*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [prefer-number-properties](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/prefer-number-properties.md)\n*   Number.parseInt() - MDN - [Documentation for Number.parseInt() method](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/parseInt)\n*   Number.parseFloat() - MDN - [Documentation for Number.parseFloat() method](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/parseFloat)\n*   Number.isNaN() - MDN - [Documentation for Number.isNaN() method and its differences from global isNaN()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/isNaN)\n*   Number.isFinite() - MDN - [Documentation for Number.isFinite() method and its differences from global isFinite()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/isFinite)\n\n#### Overview\n\nThis rule raises an issue when global functions like `parseInt()`, `parseFloat()`, `isNaN()`, `isFinite()` or global values like `NaN`, `Infinity` are used instead of their `Number` constructor equivalents."},{"id":"typescript:S7780","title":"String literals with escaped backslashes should use `String.raw` template literals","description":"#### Overview\n\nAn issue is raised when a string literal contains escaped backslashes (`\\\\`) that could be simplified using `String.raw` template literals.\n\n#### Why is this an issue?\n\nString literals with escaped backslashes can be difficult to read and maintain. Each backslash character must be escaped with another backslash, creating sequences like `\\\\` that are hard to interpret at a glance.\n\nThis problem is particularly common when working with:\n\n*   File paths on Windows systems\n*   Regular expression patterns\n*   LaTeX or other markup that uses backslashes\n*   Any string content that naturally contains backslash characters\n\nThe `String.raw` template literal provides a cleaner alternative. It treats backslashes literally without requiring escaping, making the code more readable and less error-prone. The intent becomes clearer, and there’s less chance of accidentally missing or adding extra backslashes during maintenance.\n\n##### What is the potential impact?\n\nUsing escaped backslashes instead of `String.raw` reduces code readability and increases the likelihood of errors when maintaining string literals. While this doesn’t cause runtime issues, it makes the codebase harder to understand and modify correctly.\n\n##### How to fix?\n\nReplace string literals containing escaped backslashes with `String.raw` template literals. The backslashes inside the template literal don’t need to be escaped.\n\n##### Non-compliant code example\n\n```\nconst filePath = \"C:\\\\Users\\\\Documents\\\\file.txt\"; // Noncompliant\n```\n\n##### Compliant code example\n\n```\nconst filePath = String.raw`C:\\Users\\Documents\\file.txt`;\n```\n\n##### Documentation\n\n*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [prefer-string-raw](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/prefer-string-raw.md)\n*   String.raw - MDN Web Docs - [Official documentation for the String.raw template literal tag](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/raw)\n*   Template literals - MDN Web Docs - [Comprehensive guide to template literals in JavaScript](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Template_literals)"}],"clearedIds":["0a17673f-50d3-4195-aa55-eecb4ba361c4","0f39c783-4bd2-4837-b345-9838932a828d","88b14c12-d87d-4d59-9645-9fd01fb7088a","ab6ce604-bca3-4e66-95d3-a2f227dee3a5","f24885ec-af19-426d-b3ca-4e51ff7deb8f"]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [x] [0a17673f-50d3-4195-aa55-eecb4ba361c4] `typescript:S7780` — \`String.raw\` should be used to avoid escaping \`\\\`. (src/todos/scanningSnapshot.ts) (not returned)
- [x] [0f39c783-4bd2-4837-b345-9838932a828d] `typescript:S7780` — \`String.raw\` should be used to avoid escaping \`\\\`. (src/todos/scanningSnapshot.ts) (not returned)
- [x] [1be41e3f-076b-4701-b181-d62ff9e4a2b9] `typescript:S5869` — Remove duplicates in this character class. (src/todos/scanningSnapshot.ts)
- [x] [2874f247-5e65-4716-80b6-25eb3e985a75] `typescript:S7773` — Prefer \`Number.NaN\` over \`NaN\`. (src/todos/scanningSnapshot.ts)
- [x] [7349666e-9633-4280-863f-e915e81c89ee] `typescript:S6582` — Prefer using an optional chain expression instead, as it's more concise and easier to read. (src/todos/scanningSnapshot.ts)
- [x] [88b14c12-d87d-4d59-9645-9fd01fb7088a] `typescript:S4043` — Move this array "sort" operation to a separate statement or replace it with "toSorted". (src/todos/scanningSnapshot.ts) (not returned)
- [x] [ab6ce604-bca3-4e66-95d3-a2f227dee3a5] `typescript:S3358` — Extract this nested ternary operation into an independent statement. (src/todos/scanningSnapshot.ts) (not returned)
- [x] [f24885ec-af19-426d-b3ca-4e51ff7deb8f] `typescript:S3358` — Extract this nested ternary operation into an independent statement. (src/todos/scanningSnapshot.ts) (not returned)

### End Findings

- [x] Scan findings are resolved and cleared by the latest scanner results
- [x] Verify changes with local tests


## Resume Context

**Current state:** Removed redundant CR/LF entries because \s already matches them; simplified the optional project comparison. Full tests pass (862 passing, 1 pending) and TypeScript check is clean. The stored scanner snapshot predates this edit.
**Next step:** Run a fresh SonarQube analysis/import to confirm finding clearance before completing.

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-23T00:04:57.332Z. Scanner findings: 3 resolved, 0 open, 0 unknown, 5 cleared (not returned).
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->


## Work Log

### 2026-12-23T00:04:57.332Z - Scanner import

Scanner findings: 3 resolved, 0 open, 0 unknown, 5 cleared (not returned). Status changed to completed.

### 2026-12-17T20:25:35.575Z - Scanner import

Scanner findings: 1 resolved, 2 open, 0 unknown, 5 cleared (not returned). Status changed to in-progress.

### 2026-12-15T00:24:16.807Z - Scanner import

Scanner findings: 1 resolved, 0 open, 0 unknown, 5 cleared (not returned). Status changed to completed.

### 2026-12-15 - Local SonarQube finding remediation

- Replaced the remaining global `NaN` reference with `Number.NaN`.
- Validation: `npm run compile && npm test` passed (800 passing, 1 pending); scoped Biome lint passed; `git diff --check` passed for the changed source/test files.
- The imported SonarQube snapshot predates this edit. Scanner finding and scan-clearance criteria remain open pending a fresh full-project SonarQube analysis.

### 2026-12-14T23:54:53.176Z - Scanner import

Scanner findings: 0 resolved, 1 open, 0 unknown, 5 cleared (not returned). Status changed to in-progress.

### 2026-12-14T04:30:37.408Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 5 cleared (not returned).

### 2026-12-14T03:30:20.180Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 5 cleared (not returned).

### 2026-12-14T02:15:57.324Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 5 cleared (not returned).

### 2026-12-14T02:12:35.699Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 5 cleared (not returned).

### 2026-12-09T06:45:16.417Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 5 cleared (not returned).

### 2026-10-27 - Address SonarQube findings sq-013

**By:** Kilo

**Actions:**
- Replaced escaped backslashes in `readScanningProvenance` RegExp with `String.raw` template literal (fixes S7780 at line 68).
- Extracted `ESCAPE_LT = String.raw\`\u003c\`` module-level constant and used it in `serializeScanningSnapshot` via `.split("<").join()` instead of nested template literal with `.replace()` (fixes S7780 at line 163 and S4624 nested template literal).
- Moved `current.sort((a, b) => a.id.localeCompare(b.id))` to a separate statement before the return object in `reconcileScanningSnapshot` (fixes S4043 at line 209).
- Extracted outer `branch === undefined` ternary in `scanningIdentity` into if/else, removing nested ternary (fixes S3358 at lines 35 and 38).
- Added regression tests in src/test/scanningSnapshot.test.ts: String.raw form for escaped backslash, scanningIdentity branch distinction, findings sort order.
- Verified TypeScript compilation passes (`npm run compile`).
- Verified serialize/read round-trip preserves messages with `<` and backslashes.
- Ran fresh SonarQube analyze_code_snippet on the complete final production file: 0 issues reported.

**Learnings:**
- `String.raw` template literals preserve backslashes literally without double-escaping.
- Extracting nested ternaries into if/else preserves the same identity hash output.
- Moving sort to a separate statement preserves array mutation semantics while satisfying S4043.
- `.split("<").join()` avoids both the S7781 `replace` vs `replaceAll` suggestion and the S4624 nested template literal issue.

### 2026-10-27 - Integration verification

- Reviewed the completed production/test changes after recovery from the user-reported unrelated editor crash
- Final `npm test`: compilation and lint pass, 342 tests pass, including scanner identity, serialization, and ordering regressions; one unrelated failure remains in the unchanged user-owned `src/test/codeScanning.test.ts` edit
- `npm run test:canvas`: 247 pass, one unrelated existing error-message assertion failure
- `git diff --check` passes; retained ready pending full-project scan confirmation

### 2026-11-26 - Verified SonarQube clearance and completed lifecycle

**By:** Kilo

**Actions:**

- Reviewed imported SonarQube results retrieved at `2026-11-26T10:07:09.106Z` for the Default branch; findings absent from the results are treated as verified clearance per user instruction.
- `npm test`: 563 passing; `npm run compile`: passed.
- Checked the verification criterion, marked the review complete, and moved this todo from `ready` to `completed`.



### 2026-12-17T20:34:41.017Z

Simplified the overlapping whitespace/control regex character class to [\s\0] and used optional chaining in scope comparison. Verified with npm test (862 passing, 1 pending, exit 0) and npx tsc -p ./ --noEmit. Fresh SonarQube analysis is still needed to confirm scan clearance.

req:sq013-sonar-leftover-fix-2026-12-17

