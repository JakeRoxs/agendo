---
status: completed
priority: p1
issue_id: "sq-036"
tags: [code-scanning, sonarqube]
dependencies: []
scan_identity: 48f06d778c7833d49e42977d3c2fe80ba495228513790392178001786554d907
scan_source: sonarqube
scan_scope: "sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351"
scan_grouping: file
scan_target: "resources/canvas/agendo-work-session/statusLifecycle.js"
scan_refreshed_at: "2026-12-16T06:34:15.639Z"
scan_analysis_branch: "main"
scan_analyzed_at: "2026-12-16T06:25:47.000Z"
scan_review_required: false
---

# resources/canvas/agendo-work-session/statusLifecycle.js

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-16T06:34:15.639Z

**Branch:** main

**Latest analysis reported by SonarQube:** 2026-12-16T06:25:47.000Z

6 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### File: resources/canvas/agendo-work-session/statusLifecycle.js | Line: not reported

**Rule:** javascript:S8786

**Problem:** Simplify this regular expression to reduce its runtime, as it has super-linear performance due to backtracking.

**Severity:** MAJOR

[View finding 48087a5c-9af7-4239-8721-de33a9616c46](sonarqube-issue://open?key=48087a5c-9af7-4239-8721-de33a9616c46&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: resources/canvas/agendo-work-session/statusLifecycle.js | Line: not reported

**Rule:** javascript:S7780

**Problem:** \`String.raw\` should be used to avoid escaping \`\\\`.

**Severity:** MINOR

[View finding 8eb6a6cb-dd91-4ade-aa58-d095d77a44fc](sonarqube-issue://open?key=8eb6a6cb-dd91-4ade-aa58-d095d77a44fc&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: resources/canvas/agendo-work-session/statusLifecycle.js | Line: not reported

**Rule:** javascript:S3776

**Problem:** Refactor this function to reduce its Cognitive Complexity from 21 to the 15 allowed.

**Severity:** CRITICAL

[View finding a09c24ad-2c02-4aca-a0f2-208369b394e4](sonarqube-issue://open?key=a09c24ad-2c02-4aca-a0f2-208369b394e4&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: resources/canvas/agendo-work-session/statusLifecycle.js | Line: not reported

**Rule:** javascript:S8786

**Problem:** Simplify this regular expression to reduce its runtime, as it has super-linear performance due to backtracking.

**Severity:** MAJOR

[View finding af481d33-e6d8-4f64-86e6-c31c33496572](sonarqube-issue://open?key=af481d33-e6d8-4f64-86e6-c31c33496572&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: resources/canvas/agendo-work-session/statusLifecycle.js | Line: not reported

**Rule:** javascript:S6582

**Problem:** Prefer using an optional chain expression instead, as it's more concise and easier to read.

**Severity:** MINOR

[View finding cd065222-9ac3-47f9-a19f-5f7d2e3b101d](sonarqube-issue://open?key=cd065222-9ac3-47f9-a19f-5f7d2e3b101d&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: resources/canvas/agendo-work-session/statusLifecycle.js | Line: not reported

**Rule:** javascript:S1135

**Problem:** Complete the task associated to this "TODO" comment.

**Severity:** INFO

[View finding deb97cf9-fa83-4d4b-9d95-14a787864486](sonarqube-issue://open?key=deb97cf9-fa83-4d4b-9d95-14a787864486&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

### Rule: Track uses of "TODO" tags

**Rule ID:** javascript:S1135

#### References

*   CWE - [CWE-546 - Suspicious Comment](https://cwe.mitre.org/data/definitions/546)

#### Why is this an issue?

Developers often use `TODO` tags to mark areas in the code where additional work or improvements are needed but are not implemented immediately. However, these `TODO` tags sometimes get overlooked or forgotten, leading to incomplete or unfinished code. This rule aims to identify and address unattended `TODO` tags to ensure a clean and maintainable codebase. This description explores why this is a problem and how it can be fixed to improve the overall code quality.

##### What is the potential impact?

Unattended `TODO` tags in code can have significant implications for the development process and the overall codebase.

Incomplete Functionality: When developers leave `TODO` tags without implementing the corresponding code, it results in incomplete functionality within the software. This can lead to unexpected behavior or missing features, adversely affecting the end-user experience.

Missed Bug Fixes: If developers do not promptly address `TODO` tags, they might overlook critical bug fixes and security updates. Delayed bug fixes can result in more severe issues and increase the effort required to resolve them later.

Impact on Collaboration: In team-based development environments, unattended `TODO` tags can hinder collaboration. Other team members might not be aware of the intended changes, leading to conflicts or redundant efforts in the codebase.

Codebase Bloat: The accumulation of unattended `TODO` tags over time can clutter the codebase and make it difficult to distinguish between work in progress and completed code. This bloat can make it challenging to maintain an organized and efficient codebase.

Addressing this code smell is essential to ensure a maintainable, readable, reliable codebase and promote effective collaboration among developers.

##### Noncompliant code example

```
function doSomething() {
  // TODO
}
```

##### Exceptions

This rule ignores `TODO` comments that include a Jira issue key after the `TODO` marker on the same line.

```
function doSomething() {
  // TODO JS-1234 remove this later
  // TODO fix this. See JS-1234.
}
```

### Rule: Cognitive Complexity of functions should not be too high

**Rule ID:** javascript:S3776

#### References

##### Documentation

*   Sonar - [Cognitive Complexity](https://www.sonarsource.com/docs/CognitiveComplexity.pdf)

##### Articles & blog posts

*   Sonar Blog - [5 Clean Code Tips for Reducing Cognitive Complexity](https://www.sonarsource.com/blog/5-clean-code-tips-for-reducing-cognitive-complexity/)

#### Overview

This rule raises an issue when the code cognitive complexity of a function is above a certain threshold.

#### How to fix it

Reducing cognitive complexity can be challenging.  
Here are a few suggestions:

*   **Extract complex conditions in a new function.**  
    Mixed operators in condition will increase complexity. Extracting the condition in a new function with an appropriate name will reduce cognitive load.
*   **Break down large functions.**  
    Large functions can be hard to understand and maintain. If a function is doing too many things, consider breaking it down into smaller, more manageable functions. Each function should have a single responsibility.
*   **Avoid deep nesting by returning early.**  
    To avoid the nesting of conditions, process exceptional cases first and return early.
*   **Use null-safe operations (if available in the language).**  
    When available the `.?` or `??` operator replaces multiple tests and simplifies the flow.

**Extraction of a complex condition in a new function.**

##### Noncompliant code example

The code is using a complex condition and has a cognitive cost of 3.

```
function calculateFinalPrice(user, cart) {
  let total = calculateTotal(cart);
  if (user.hasMembership                       // +1 (if)
    && user.orders > 10                        // +1 (more than one condition)
    && user.accountActive
    && !user.hasDiscount
    || user.orders === 1) {                    // +1 (change of operator in condition)
      total = applyDiscount(user, total);
  }
  return total;
}
```

##### Compliant solution

Even if the cognitive complexity of the whole program did not change, it is easier for a reader to understand the code of the `calculateFinalPrice` function, which now only has a cognitive cost of 1.

```
function calculateFinalPrice(user, cart) {
  let total = calculateTotal(cart);
  if (isEligibleForDiscount(user)) {       // +1 (if)
    total = applyDiscount(user, total);
  }
  return total;
}

function isEligibleForDiscount(user) {
  return user.hasMembership
    && user.orders > 10                     // +1 (more than one condition)
    && user.accountActive
    && !user.hasDiscount
    || user.orders === 1                    // +1 (change of operator in condition)
}
```

**Break down large functions.**

##### Noncompliant code example

For example, consider a function that calculates the total price of a shopping cart, including sales tax and shipping.  
_Note:_ The code is simplified here, to illustrate the purpose. Please imagine there is more happening in the `for` loops.

```
function calculateTotal(cart) {
  let total = 0;
  for (let i = 0; i < cart.length; i++) {       // +1 (for)
    total += cart[i].price;
  }

  // calculateSalesTax
  for (let i = 0; i < cart.length; i++) {       // +1 (for)
    total += 0.2 * cart[i].price;
  }

  //calculateShipping
  total += 5 * cart.length;

  return total;
}
```

This function could be refactored into smaller functions: The complexity is spread over multiple functions and the complex `calculateTotal` has now a complexity score of zero.

##### Compliant solution

```
function calculateTotal(cart) {
  let total = calculateSubtotal(cart);
  total += calculateSalesTax(cart);
  total += calculateShipping(cart);
  return total;
}

function calculateSubtotal(cart) {
  let subTotal = 0;
  for (const item of cart) {        // +1 (for)
    subTotal += item.price;
  }
  return subTotal;
}

function calculateSalesTax(cart) {
  let salesTax = 0;
  for (const item of cart) {        // +1 (for)
    salesTax += 0.2 * item.price;
  }
  return salesTax;
}

function calculateShipping(cart) {
  return 5 * cart.length;
}
```

**Avoid deep nesting by returning early.**

##### Noncompliant code example

The below code has a cognitive complexity of 6.

```
function calculateDiscount(price, user) {
  if (isEligibleForDiscount(user)) {  // +1 ( if )
    if (user?.hasMembership) {        // +2 ( nested if )
      return price * 0.9;
  } else if (user?.orders === 1 ) {   // +1 ( else )
          return price * 0.95;
    } else {                          // +1 ( else )
      return price;
    }
  } else {                            // +1 ( else )
    return price;
  }
}
```

##### Compliant solution

Checking for the edge case first flattens the `if` statements and reduces the cognitive complexity to 3.

```
function calculateDiscount(price, user) {
    if (!isEligibleForDiscount(user)) {  // +1 ( if )
      return price;
    }
    if (user?.hasMembership) {           // +1 ( if )
      return price * 0.9;
    }
    if (user?.orders === 1) {            // +1 ( if )
      return price * 0.95;
    }
    return price;
}
```

**Use the optional chaining operator to access data.**

In the below code, the cognitive complexity is increased due to the multiple checks required to access the manufacturer’s name. This can be simplified using the optional chaining operator.

##### Noncompliant code example

```
let manufacturerName = null;

if (product && product.details && product.details.manufacturer) { // +1 (if) +1 (multiple condition)
    manufacturerName = product.details.manufacturer.name;
}
if (manufacturerName) { // +1 (if)
  console.log(manufacturerName);
} else {
  console.log('Manufacturer name not found');
}
```

##### Compliant solution

The optional chaining operator will return `undefined` if any reference in the chain is `undefined` or `null`, avoiding multiple checks:

```
let manufacturerName = product?.details?.manufacturer?.name;

if (manufacturerName) { // +1 (if)
  console.log(manufacturerName);
} else {
  console.log('Manufacturer name not found');
}
```

##### Pitfalls

As this code is complex, ensure that you have unit tests that cover the code before refactoring.

#### Why is this an issue?

Cognitive Complexity is a measure of how hard it is to understand the control flow of a unit of code. Code with high cognitive complexity is hard to read, understand, test, and modify.

As a rule of thumb, high cognitive complexity is a sign that the code should be refactored into smaller, easier-to-manage pieces.

##### Which syntax in code does impact cognitive complexity score?

Here are the core concepts:

*   **Cognitive complexity is incremented each time the code breaks the normal linear reading flow.**  
    This concerns, for example, loop structures, conditionals, catches, switches, jumps to labels, and conditions mixing multiple operators.
*   **Each nesting level increases complexity.**  
    During code reading, the deeper you go through nested layers, the harder it becomes to keep the context in mind.
*   **Method calls are free**  
    A well-picked method name is a summary of multiple lines of code. A reader can first explore a high-level view of what the code is performing then go deeper and deeper by looking at called functions content.  
    _Note:_ This does not apply to recursive calls, those will increment cognitive score.

The method of computation is fully detailed in the pdf linked in the resources.

Note that the calculation of cognitive complexity at function level deviates from the documented process. Given the functional nature of JavaScript, nesting functions is a prevalent practice, especially within frameworks like React.js. Consequently, the cognitive complexity of functions remains independent from one another. This means that the complexity of a nesting function does not increase with the complexity of nested functions.

##### What is the potential impact?

Developers spend more time reading and understanding code than writing it. High cognitive complexity slows down changes and increases the cost of maintenance.

##### Exceptions

Cognitive complexity calculations exclude logical expressions using the `||` and `??` operators.

```
function greet(name) {
    name = name || 'Guest';
    console.log('Hello, ' + name + '!');
}
```

### Rule: Optional chaining should be preferred

**Rule ID:** javascript:S6582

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

### Rule: String literals with escaped backslashes should use \`String.raw\` template literals

**Rule ID:** javascript:S7780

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

#### Overview

An issue is raised when a string literal contains escaped backslashes (`\\`) that could be simplified using `String.raw` template literals.

### Rule: Regular expressions should not cause non-linear backtracking

**Rule ID:** javascript:S8786

#### Why is this an issue?

Regular expression engines use backtracking to try all possible execution paths when evaluating a pattern against an input. In some cases, this leads to non-linear backtracking where the worst-case evaluation time grows polynomially (e.g., O(n²) or O(n³)) with the input size. While not as severe as catastrophic backtracking, such patterns can significantly degrade application performance when processing large or untrusted inputs.

This rule reports regular expressions that exhibit non-linear backtracking behavior.

#### Overview

Regular expression engines rely on backtracking to evaluate patterns against input. Certain regex patterns lead to non-linear backtracking, where the evaluation time grows polynomially with input size.

#### How to fix it

To fix a regular expression with non-linear backtracking, consider the following strategies:

*   Replace `.` with negated character classes to exclude separators where applicable (e.g., `[^,]*` instead of `.*` before `,`).
*   Use bounded quantifiers such as `{1,5}` to limit repetitions.
*   Restructure alternations and quantifiers to eliminate ambiguity — avoid patterns where multiple alternatives can match the same character.
*   JavaScript does not support possessive quantifiers, but atomic grouping can be emulated using lookahead assertions and backreferences.
*   Use a non-backtracking implementation such as [node-re2](https://github.com/uhop/node-re2/).

The following examples illustrate two distinct causes of non-linear backtracking. The first shows a pattern that is polynomial when unanchored: without a start anchor, the engine retries the pattern at every position, leading to quadratic evaluation time when there is no match. The second shows ambiguous alternation, which causes quadratic backtracking regardless of anchoring because multiple alternatives can match the same input in different ways.

##### Noncompliant code example

```
/a+b/.test(input); // Noncompliant - polynomial backtracking when the pattern does not match
```

```
/(a|aa)+/.test(input); // Noncompliant - ambiguous alternation causes quadratic backtracking
```

##### Compliant solution

Adding a start anchor prevents the engine from retrying at every position:

```
/^a+b/.test(input); // Compliant - anchor eliminates redundant backtracking positions
```

Restructuring the alternation to eliminate the overlap removes the quadratic behavior:

```
/a+/.test(input); // Compliant - unambiguous
```

#### References

##### Articles & blog posts

*   [owasp.org](https://owasp.org/www-community/attacks/Regular_expression_Denial_of_Service_-_ReDoS) - Regular expression Denial of Service - ReDoS
*   [regular-expressions.info](https://www.regular-expressions.info/catastrophic.html) - Runaway Regular Expressions: Catastrophic Backtracking

##### Related rules

*   [S5852](/coding_rules#rule_key=javascript%3AS5852) - Regular expressions should not cause catastrophic backtracking

<!-- agendo:scan-snapshot
{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"resources/canvas/agendo-work-session/statusLifecycle.js","version":1,"retrievedAt":"2026-12-16T06:34:15.639Z","analysisBranch":"main","analyzedAt":"2026-12-16T06:25:47.000Z","findings":[{"id":"48087a5c-9af7-4239-8721-de33a9616c46","rule":"javascript:S8786","severity":"MAJOR","message":"Simplify this regular expression to reduce its runtime, as it has super-linear performance due to backtracking.","path":"resources/canvas/agendo-work-session/statusLifecycle.js","resolved":true,"returned":true},{"id":"8eb6a6cb-dd91-4ade-aa58-d095d77a44fc","rule":"javascript:S7780","severity":"MINOR","message":"`String.raw` should be used to avoid escaping `\\`.","path":"resources/canvas/agendo-work-session/statusLifecycle.js","resolved":true,"returned":true},{"id":"a09c24ad-2c02-4aca-a0f2-208369b394e4","rule":"javascript:S3776","severity":"CRITICAL","message":"Refactor this function to reduce its Cognitive Complexity from 21 to the 15 allowed.","path":"resources/canvas/agendo-work-session/statusLifecycle.js","resolved":true,"returned":true},{"id":"af481d33-e6d8-4f64-86e6-c31c33496572","rule":"javascript:S8786","severity":"MAJOR","message":"Simplify this regular expression to reduce its runtime, as it has super-linear performance due to backtracking.","path":"resources/canvas/agendo-work-session/statusLifecycle.js","resolved":true,"returned":true},{"id":"cd065222-9ac3-47f9-a19f-5f7d2e3b101d","rule":"javascript:S6582","severity":"MINOR","message":"Prefer using an optional chain expression instead, as it's more concise and easier to read.","path":"resources/canvas/agendo-work-session/statusLifecycle.js","resolved":true,"returned":true},{"id":"deb97cf9-fa83-4d4b-9d95-14a787864486","rule":"javascript:S1135","severity":"INFO","message":"Complete the task associated to this \"TODO\" comment.","path":"resources/canvas/agendo-work-session/statusLifecycle.js","resolved":true,"returned":true}],"rules":[{"id":"javascript:S1135","title":"Track uses of \"TODO\" tags","description":"#### References\n\n*   CWE - [CWE-546 - Suspicious Comment](https://cwe.mitre.org/data/definitions/546)\n\n#### Why is this an issue?\n\nDevelopers often use `TODO` tags to mark areas in the code where additional work or improvements are needed but are not implemented immediately. However, these `TODO` tags sometimes get overlooked or forgotten, leading to incomplete or unfinished code. This rule aims to identify and address unattended `TODO` tags to ensure a clean and maintainable codebase. This description explores why this is a problem and how it can be fixed to improve the overall code quality.\n\n##### What is the potential impact?\n\nUnattended `TODO` tags in code can have significant implications for the development process and the overall codebase.\n\nIncomplete Functionality: When developers leave `TODO` tags without implementing the corresponding code, it results in incomplete functionality within the software. This can lead to unexpected behavior or missing features, adversely affecting the end-user experience.\n\nMissed Bug Fixes: If developers do not promptly address `TODO` tags, they might overlook critical bug fixes and security updates. Delayed bug fixes can result in more severe issues and increase the effort required to resolve them later.\n\nImpact on Collaboration: In team-based development environments, unattended `TODO` tags can hinder collaboration. Other team members might not be aware of the intended changes, leading to conflicts or redundant efforts in the codebase.\n\nCodebase Bloat: The accumulation of unattended `TODO` tags over time can clutter the codebase and make it difficult to distinguish between work in progress and completed code. This bloat can make it challenging to maintain an organized and efficient codebase.\n\nAddressing this code smell is essential to ensure a maintainable, readable, reliable codebase and promote effective collaboration among developers.\n\n##### Noncompliant code example\n\n```\nfunction doSomething() {\n  // TODO\n}\n```\n\n##### Exceptions\n\nThis rule ignores `TODO` comments that include a Jira issue key after the `TODO` marker on the same line.\n\n```\nfunction doSomething() {\n  // TODO JS-1234 remove this later\n  // TODO fix this. See JS-1234.\n}\n```"},{"id":"javascript:S3776","title":"Cognitive Complexity of functions should not be too high","description":"#### References\n\n##### Documentation\n\n*   Sonar - [Cognitive Complexity](https://www.sonarsource.com/docs/CognitiveComplexity.pdf)\n\n##### Articles & blog posts\n\n*   Sonar Blog - [5 Clean Code Tips for Reducing Cognitive Complexity](https://www.sonarsource.com/blog/5-clean-code-tips-for-reducing-cognitive-complexity/)\n\n#### Overview\n\nThis rule raises an issue when the code cognitive complexity of a function is above a certain threshold.\n\n#### How to fix it\n\nReducing cognitive complexity can be challenging.  \nHere are a few suggestions:\n\n*   **Extract complex conditions in a new function.**  \n    Mixed operators in condition will increase complexity. Extracting the condition in a new function with an appropriate name will reduce cognitive load.\n*   **Break down large functions.**  \n    Large functions can be hard to understand and maintain. If a function is doing too many things, consider breaking it down into smaller, more manageable functions. Each function should have a single responsibility.\n*   **Avoid deep nesting by returning early.**  \n    To avoid the nesting of conditions, process exceptional cases first and return early.\n*   **Use null-safe operations (if available in the language).**  \n    When available the `.?` or `??` operator replaces multiple tests and simplifies the flow.\n\n**Extraction of a complex condition in a new function.**\n\n##### Noncompliant code example\n\nThe code is using a complex condition and has a cognitive cost of 3.\n\n```\nfunction calculateFinalPrice(user, cart) {\n  let total = calculateTotal(cart);\n  if (user.hasMembership                       // +1 (if)\n    && user.orders > 10                        // +1 (more than one condition)\n    && user.accountActive\n    && !user.hasDiscount\n    || user.orders === 1) {                    // +1 (change of operator in condition)\n      total = applyDiscount(user, total);\n  }\n  return total;\n}\n```\n\n##### Compliant solution\n\nEven if the cognitive complexity of the whole program did not change, it is easier for a reader to understand the code of the `calculateFinalPrice` function, which now only has a cognitive cost of 1.\n\n```\nfunction calculateFinalPrice(user, cart) {\n  let total = calculateTotal(cart);\n  if (isEligibleForDiscount(user)) {       // +1 (if)\n    total = applyDiscount(user, total);\n  }\n  return total;\n}\n\nfunction isEligibleForDiscount(user) {\n  return user.hasMembership\n    && user.orders > 10                     // +1 (more than one condition)\n    && user.accountActive\n    && !user.hasDiscount\n    || user.orders === 1                    // +1 (change of operator in condition)\n}\n```\n\n**Break down large functions.**\n\n##### Noncompliant code example\n\nFor example, consider a function that calculates the total price of a shopping cart, including sales tax and shipping.  \n_Note:_ The code is simplified here, to illustrate the purpose. Please imagine there is more happening in the `for` loops.\n\n```\nfunction calculateTotal(cart) {\n  let total = 0;\n  for (let i = 0; i \u003c cart.length; i++) {       // +1 (for)\n    total += cart[i].price;\n  }\n\n  // calculateSalesTax\n  for (let i = 0; i \u003c cart.length; i++) {       // +1 (for)\n    total += 0.2 * cart[i].price;\n  }\n\n  //calculateShipping\n  total += 5 * cart.length;\n\n  return total;\n}\n```\n\nThis function could be refactored into smaller functions: The complexity is spread over multiple functions and the complex `calculateTotal` has now a complexity score of zero.\n\n##### Compliant solution\n\n```\nfunction calculateTotal(cart) {\n  let total = calculateSubtotal(cart);\n  total += calculateSalesTax(cart);\n  total += calculateShipping(cart);\n  return total;\n}\n\nfunction calculateSubtotal(cart) {\n  let subTotal = 0;\n  for (const item of cart) {        // +1 (for)\n    subTotal += item.price;\n  }\n  return subTotal;\n}\n\nfunction calculateSalesTax(cart) {\n  let salesTax = 0;\n  for (const item of cart) {        // +1 (for)\n    salesTax += 0.2 * item.price;\n  }\n  return salesTax;\n}\n\nfunction calculateShipping(cart) {\n  return 5 * cart.length;\n}\n```\n\n**Avoid deep nesting by returning early.**\n\n##### Noncompliant code example\n\nThe below code has a cognitive complexity of 6.\n\n```\nfunction calculateDiscount(price, user) {\n  if (isEligibleForDiscount(user)) {  // +1 ( if )\n    if (user?.hasMembership) {        // +2 ( nested if )\n      return price * 0.9;\n  } else if (user?.orders === 1 ) {   // +1 ( else )\n          return price * 0.95;\n    } else {                          // +1 ( else )\n      return price;\n    }\n  } else {                            // +1 ( else )\n    return price;\n  }\n}\n```\n\n##### Compliant solution\n\nChecking for the edge case first flattens the `if` statements and reduces the cognitive complexity to 3.\n\n```\nfunction calculateDiscount(price, user) {\n    if (!isEligibleForDiscount(user)) {  // +1 ( if )\n      return price;\n    }\n    if (user?.hasMembership) {           // +1 ( if )\n      return price * 0.9;\n    }\n    if (user?.orders === 1) {            // +1 ( if )\n      return price * 0.95;\n    }\n    return price;\n}\n```\n\n**Use the optional chaining operator to access data.**\n\nIn the below code, the cognitive complexity is increased due to the multiple checks required to access the manufacturer’s name. This can be simplified using the optional chaining operator.\n\n##### Noncompliant code example\n\n```\nlet manufacturerName = null;\n\nif (product && product.details && product.details.manufacturer) { // +1 (if) +1 (multiple condition)\n    manufacturerName = product.details.manufacturer.name;\n}\nif (manufacturerName) { // +1 (if)\n  console.log(manufacturerName);\n} else {\n  console.log('Manufacturer name not found');\n}\n```\n\n##### Compliant solution\n\nThe optional chaining operator will return `undefined` if any reference in the chain is `undefined` or `null`, avoiding multiple checks:\n\n```\nlet manufacturerName = product?.details?.manufacturer?.name;\n\nif (manufacturerName) { // +1 (if)\n  console.log(manufacturerName);\n} else {\n  console.log('Manufacturer name not found');\n}\n```\n\n##### Pitfalls\n\nAs this code is complex, ensure that you have unit tests that cover the code before refactoring.\n\n#### Why is this an issue?\n\nCognitive Complexity is a measure of how hard it is to understand the control flow of a unit of code. Code with high cognitive complexity is hard to read, understand, test, and modify.\n\nAs a rule of thumb, high cognitive complexity is a sign that the code should be refactored into smaller, easier-to-manage pieces.\n\n##### Which syntax in code does impact cognitive complexity score?\n\nHere are the core concepts:\n\n*   **Cognitive complexity is incremented each time the code breaks the normal linear reading flow.**  \n    This concerns, for example, loop structures, conditionals, catches, switches, jumps to labels, and conditions mixing multiple operators.\n*   **Each nesting level increases complexity.**  \n    During code reading, the deeper you go through nested layers, the harder it becomes to keep the context in mind.\n*   **Method calls are free**  \n    A well-picked method name is a summary of multiple lines of code. A reader can first explore a high-level view of what the code is performing then go deeper and deeper by looking at called functions content.  \n    _Note:_ This does not apply to recursive calls, those will increment cognitive score.\n\nThe method of computation is fully detailed in the pdf linked in the resources.\n\nNote that the calculation of cognitive complexity at function level deviates from the documented process. Given the functional nature of JavaScript, nesting functions is a prevalent practice, especially within frameworks like React.js. Consequently, the cognitive complexity of functions remains independent from one another. This means that the complexity of a nesting function does not increase with the complexity of nested functions.\n\n##### What is the potential impact?\n\nDevelopers spend more time reading and understanding code than writing it. High cognitive complexity slows down changes and increases the cost of maintenance.\n\n##### Exceptions\n\nCognitive complexity calculations exclude logical expressions using the `||` and `??` operators.\n\n```\nfunction greet(name) {\n    name = name || 'Guest';\n    console.log('Hello, ' + name + '!');\n}\n```"},{"id":"javascript:S6582","title":"Optional chaining should be preferred","description":"#### How to fix it\n\nReplace with `?.` optional chaining the logical expression that checks for `null`/`undefined` before accessing the property of an object, the element of an array, or calling a function.\n\n##### Noncompliant code example\n\n```\nfunction foo(obj, arr, fn) {\n    if (obj && obj.value) {}\n    if (arr && arr[0])    {}\n    if (fn && fn(42))     {}\n}\n```\n\n##### Compliant solution\n\n```\nfunction foo(obj, arr, fn) {\n    if (obj?.value) {}\n    if (arr?.[0])   {}\n    if (fn?.(42))   {}\n}\n```\n\n#### Why is this an issue?\n\nOptional chaining allows to safely access nested properties or methods of an object without having to check for the existence of each intermediate property manually. It provides a concise and safe way to access nested properties or methods without having to write complex and error-prone `null`/`undefined` checks.\n\nThis rule flags logical operations that can be safely replaced with the `?.` optional chaining operator.\n\n#### References\n\n##### Documentation\n\n*   [typescript-eslint](https://typescript-eslint.io/) - Rule [prefer-optional-chain](https://github.com/typescript-eslint/typescript-eslint/blob/main/packages/eslint-plugin/docs/rules/prefer-optional-chain.mdx)\n*   MDN web docs - [Optional chaining](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Optional_chaining)"},{"id":"javascript:S7780","title":"String literals with escaped backslashes should use `String.raw` template literals","description":"#### Why is this an issue?\n\nString literals with escaped backslashes can be difficult to read and maintain. Each backslash character must be escaped with another backslash, creating sequences like `\\\\` that are hard to interpret at a glance.\n\nThis problem is particularly common when working with:\n\n*   File paths on Windows systems\n*   Regular expression patterns\n*   LaTeX or other markup that uses backslashes\n*   Any string content that naturally contains backslash characters\n\nThe `String.raw` template literal provides a cleaner alternative. It treats backslashes literally without requiring escaping, making the code more readable and less error-prone. The intent becomes clearer, and there’s less chance of accidentally missing or adding extra backslashes during maintenance.\n\n##### What is the potential impact?\n\nUsing escaped backslashes instead of `String.raw` reduces code readability and increases the likelihood of errors when maintaining string literals. While this doesn’t cause runtime issues, it makes the codebase harder to understand and modify correctly.\n\n##### How to fix?\n\nReplace string literals containing escaped backslashes with `String.raw` template literals. The backslashes inside the template literal don’t need to be escaped.\n\n##### Non-compliant code example\n\n```\nconst filePath = \"C:\\\\Users\\\\Documents\\\\file.txt\"; // Noncompliant\n```\n\n##### Compliant code example\n\n```\nconst filePath = String.raw`C:\\Users\\Documents\\file.txt`;\n```\n\n##### Documentation\n\n*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [prefer-string-raw](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/prefer-string-raw.md)\n*   String.raw - MDN Web Docs - [Official documentation for the String.raw template literal tag](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/raw)\n*   Template literals - MDN Web Docs - [Comprehensive guide to template literals in JavaScript](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Template_literals)\n\n#### Overview\n\nAn issue is raised when a string literal contains escaped backslashes (`\\\\`) that could be simplified using `String.raw` template literals."},{"id":"javascript:S8786","title":"Regular expressions should not cause non-linear backtracking","description":"#### Why is this an issue?\n\nRegular expression engines use backtracking to try all possible execution paths when evaluating a pattern against an input. In some cases, this leads to non-linear backtracking where the worst-case evaluation time grows polynomially (e.g., O(n²) or O(n³)) with the input size. While not as severe as catastrophic backtracking, such patterns can significantly degrade application performance when processing large or untrusted inputs.\n\nThis rule reports regular expressions that exhibit non-linear backtracking behavior.\n\n#### Overview\n\nRegular expression engines rely on backtracking to evaluate patterns against input. Certain regex patterns lead to non-linear backtracking, where the evaluation time grows polynomially with input size.\n\n#### How to fix it\n\nTo fix a regular expression with non-linear backtracking, consider the following strategies:\n\n*   Replace `.` with negated character classes to exclude separators where applicable (e.g., `[^,]*` instead of `.*` before `,`).\n*   Use bounded quantifiers such as `{1,5}` to limit repetitions.\n*   Restructure alternations and quantifiers to eliminate ambiguity — avoid patterns where multiple alternatives can match the same character.\n*   JavaScript does not support possessive quantifiers, but atomic grouping can be emulated using lookahead assertions and backreferences.\n*   Use a non-backtracking implementation such as [node-re2](https://github.com/uhop/node-re2/).\n\nThe following examples illustrate two distinct causes of non-linear backtracking. The first shows a pattern that is polynomial when unanchored: without a start anchor, the engine retries the pattern at every position, leading to quadratic evaluation time when there is no match. The second shows ambiguous alternation, which causes quadratic backtracking regardless of anchoring because multiple alternatives can match the same input in different ways.\n\n##### Noncompliant code example\n\n```\n/a+b/.test(input); // Noncompliant - polynomial backtracking when the pattern does not match\n```\n\n```\n/(a|aa)+/.test(input); // Noncompliant - ambiguous alternation causes quadratic backtracking\n```\n\n##### Compliant solution\n\nAdding a start anchor prevents the engine from retrying at every position:\n\n```\n/^a+b/.test(input); // Compliant - anchor eliminates redundant backtracking positions\n```\n\nRestructuring the alternation to eliminate the overlap removes the quadratic behavior:\n\n```\n/a+/.test(input); // Compliant - unambiguous\n```\n\n#### References\n\n##### Articles & blog posts\n\n*   [owasp.org](https://owasp.org/www-community/attacks/Regular_expression_Denial_of_Service_-_ReDoS) - Regular expression Denial of Service - ReDoS\n*   [regular-expressions.info](https://www.regular-expressions.info/catastrophic.html) - Runaway Regular Expressions: Catastrophic Backtracking\n\n##### Related rules\n\n*   [S5852](/coding_rules#rule_key=javascript%3AS5852) - Regular expressions should not cause catastrophic backtracking"}]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"default","branch":null,"snapshot":{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"resources/canvas/agendo-work-session/statusLifecycle.js","version":1,"retrievedAt":"2026-12-16T06:34:15.639Z","analysisBranch":"main","analyzedAt":"2026-12-16T06:25:47.000Z","findings":[{"id":"48087a5c-9af7-4239-8721-de33a9616c46","rule":"javascript:S8786","severity":"MAJOR","message":"Simplify this regular expression to reduce its runtime, as it has super-linear performance due to backtracking.","path":"resources/canvas/agendo-work-session/statusLifecycle.js","resolved":true,"returned":true},{"id":"8eb6a6cb-dd91-4ade-aa58-d095d77a44fc","rule":"javascript:S7780","severity":"MINOR","message":"`String.raw` should be used to avoid escaping `\\`.","path":"resources/canvas/agendo-work-session/statusLifecycle.js","resolved":true,"returned":true},{"id":"a09c24ad-2c02-4aca-a0f2-208369b394e4","rule":"javascript:S3776","severity":"CRITICAL","message":"Refactor this function to reduce its Cognitive Complexity from 21 to the 15 allowed.","path":"resources/canvas/agendo-work-session/statusLifecycle.js","resolved":true,"returned":true},{"id":"af481d33-e6d8-4f64-86e6-c31c33496572","rule":"javascript:S8786","severity":"MAJOR","message":"Simplify this regular expression to reduce its runtime, as it has super-linear performance due to backtracking.","path":"resources/canvas/agendo-work-session/statusLifecycle.js","resolved":true,"returned":true},{"id":"cd065222-9ac3-47f9-a19f-5f7d2e3b101d","rule":"javascript:S6582","severity":"MINOR","message":"Prefer using an optional chain expression instead, as it's more concise and easier to read.","path":"resources/canvas/agendo-work-session/statusLifecycle.js","resolved":true,"returned":true},{"id":"deb97cf9-fa83-4d4b-9d95-14a787864486","rule":"javascript:S1135","severity":"INFO","message":"Complete the task associated to this \"TODO\" comment.","path":"resources/canvas/agendo-work-session/statusLifecycle.js","resolved":true,"returned":true}],"rules":[{"id":"javascript:S1135","title":"Track uses of \"TODO\" tags","description":"#### References\n\n*   CWE - [CWE-546 - Suspicious Comment](https://cwe.mitre.org/data/definitions/546)\n\n#### Why is this an issue?\n\nDevelopers often use `TODO` tags to mark areas in the code where additional work or improvements are needed but are not implemented immediately. However, these `TODO` tags sometimes get overlooked or forgotten, leading to incomplete or unfinished code. This rule aims to identify and address unattended `TODO` tags to ensure a clean and maintainable codebase. This description explores why this is a problem and how it can be fixed to improve the overall code quality.\n\n##### What is the potential impact?\n\nUnattended `TODO` tags in code can have significant implications for the development process and the overall codebase.\n\nIncomplete Functionality: When developers leave `TODO` tags without implementing the corresponding code, it results in incomplete functionality within the software. This can lead to unexpected behavior or missing features, adversely affecting the end-user experience.\n\nMissed Bug Fixes: If developers do not promptly address `TODO` tags, they might overlook critical bug fixes and security updates. Delayed bug fixes can result in more severe issues and increase the effort required to resolve them later.\n\nImpact on Collaboration: In team-based development environments, unattended `TODO` tags can hinder collaboration. Other team members might not be aware of the intended changes, leading to conflicts or redundant efforts in the codebase.\n\nCodebase Bloat: The accumulation of unattended `TODO` tags over time can clutter the codebase and make it difficult to distinguish between work in progress and completed code. This bloat can make it challenging to maintain an organized and efficient codebase.\n\nAddressing this code smell is essential to ensure a maintainable, readable, reliable codebase and promote effective collaboration among developers.\n\n##### Noncompliant code example\n\n```\nfunction doSomething() {\n  // TODO\n}\n```\n\n##### Exceptions\n\nThis rule ignores `TODO` comments that include a Jira issue key after the `TODO` marker on the same line.\n\n```\nfunction doSomething() {\n  // TODO JS-1234 remove this later\n  // TODO fix this. See JS-1234.\n}\n```"},{"id":"javascript:S3776","title":"Cognitive Complexity of functions should not be too high","description":"#### References\n\n##### Documentation\n\n*   Sonar - [Cognitive Complexity](https://www.sonarsource.com/docs/CognitiveComplexity.pdf)\n\n##### Articles & blog posts\n\n*   Sonar Blog - [5 Clean Code Tips for Reducing Cognitive Complexity](https://www.sonarsource.com/blog/5-clean-code-tips-for-reducing-cognitive-complexity/)\n\n#### Overview\n\nThis rule raises an issue when the code cognitive complexity of a function is above a certain threshold.\n\n#### How to fix it\n\nReducing cognitive complexity can be challenging.  \nHere are a few suggestions:\n\n*   **Extract complex conditions in a new function.**  \n    Mixed operators in condition will increase complexity. Extracting the condition in a new function with an appropriate name will reduce cognitive load.\n*   **Break down large functions.**  \n    Large functions can be hard to understand and maintain. If a function is doing too many things, consider breaking it down into smaller, more manageable functions. Each function should have a single responsibility.\n*   **Avoid deep nesting by returning early.**  \n    To avoid the nesting of conditions, process exceptional cases first and return early.\n*   **Use null-safe operations (if available in the language).**  \n    When available the `.?` or `??` operator replaces multiple tests and simplifies the flow.\n\n**Extraction of a complex condition in a new function.**\n\n##### Noncompliant code example\n\nThe code is using a complex condition and has a cognitive cost of 3.\n\n```\nfunction calculateFinalPrice(user, cart) {\n  let total = calculateTotal(cart);\n  if (user.hasMembership                       // +1 (if)\n    && user.orders \u003e 10                        // +1 (more than one condition)\n    && user.accountActive\n    && !user.hasDiscount\n    || user.orders === 1) {                    // +1 (change of operator in condition)\n      total = applyDiscount(user, total);\n  }\n  return total;\n}\n```\n\n##### Compliant solution\n\nEven if the cognitive complexity of the whole program did not change, it is easier for a reader to understand the code of the `calculateFinalPrice` function, which now only has a cognitive cost of 1.\n\n```\nfunction calculateFinalPrice(user, cart) {\n  let total = calculateTotal(cart);\n  if (isEligibleForDiscount(user)) {       // +1 (if)\n    total = applyDiscount(user, total);\n  }\n  return total;\n}\n\nfunction isEligibleForDiscount(user) {\n  return user.hasMembership\n    && user.orders \u003e 10                     // +1 (more than one condition)\n    && user.accountActive\n    && !user.hasDiscount\n    || user.orders === 1                    // +1 (change of operator in condition)\n}\n```\n\n**Break down large functions.**\n\n##### Noncompliant code example\n\nFor example, consider a function that calculates the total price of a shopping cart, including sales tax and shipping.  \n_Note:_ The code is simplified here, to illustrate the purpose. Please imagine there is more happening in the `for` loops.\n\n```\nfunction calculateTotal(cart) {\n  let total = 0;\n  for (let i = 0; i \u003c cart.length; i++) {       // +1 (for)\n    total += cart[i].price;\n  }\n\n  // calculateSalesTax\n  for (let i = 0; i \u003c cart.length; i++) {       // +1 (for)\n    total += 0.2 * cart[i].price;\n  }\n\n  //calculateShipping\n  total += 5 * cart.length;\n\n  return total;\n}\n```\n\nThis function could be refactored into smaller functions: The complexity is spread over multiple functions and the complex `calculateTotal` has now a complexity score of zero.\n\n##### Compliant solution\n\n```\nfunction calculateTotal(cart) {\n  let total = calculateSubtotal(cart);\n  total += calculateSalesTax(cart);\n  total += calculateShipping(cart);\n  return total;\n}\n\nfunction calculateSubtotal(cart) {\n  let subTotal = 0;\n  for (const item of cart) {        // +1 (for)\n    subTotal += item.price;\n  }\n  return subTotal;\n}\n\nfunction calculateSalesTax(cart) {\n  let salesTax = 0;\n  for (const item of cart) {        // +1 (for)\n    salesTax += 0.2 * item.price;\n  }\n  return salesTax;\n}\n\nfunction calculateShipping(cart) {\n  return 5 * cart.length;\n}\n```\n\n**Avoid deep nesting by returning early.**\n\n##### Noncompliant code example\n\nThe below code has a cognitive complexity of 6.\n\n```\nfunction calculateDiscount(price, user) {\n  if (isEligibleForDiscount(user)) {  // +1 ( if )\n    if (user?.hasMembership) {        // +2 ( nested if )\n      return price * 0.9;\n  } else if (user?.orders === 1 ) {   // +1 ( else )\n          return price * 0.95;\n    } else {                          // +1 ( else )\n      return price;\n    }\n  } else {                            // +1 ( else )\n    return price;\n  }\n}\n```\n\n##### Compliant solution\n\nChecking for the edge case first flattens the `if` statements and reduces the cognitive complexity to 3.\n\n```\nfunction calculateDiscount(price, user) {\n    if (!isEligibleForDiscount(user)) {  // +1 ( if )\n      return price;\n    }\n    if (user?.hasMembership) {           // +1 ( if )\n      return price * 0.9;\n    }\n    if (user?.orders === 1) {            // +1 ( if )\n      return price * 0.95;\n    }\n    return price;\n}\n```\n\n**Use the optional chaining operator to access data.**\n\nIn the below code, the cognitive complexity is increased due to the multiple checks required to access the manufacturer’s name. This can be simplified using the optional chaining operator.\n\n##### Noncompliant code example\n\n```\nlet manufacturerName = null;\n\nif (product && product.details && product.details.manufacturer) { // +1 (if) +1 (multiple condition)\n    manufacturerName = product.details.manufacturer.name;\n}\nif (manufacturerName) { // +1 (if)\n  console.log(manufacturerName);\n} else {\n  console.log('Manufacturer name not found');\n}\n```\n\n##### Compliant solution\n\nThe optional chaining operator will return `undefined` if any reference in the chain is `undefined` or `null`, avoiding multiple checks:\n\n```\nlet manufacturerName = product?.details?.manufacturer?.name;\n\nif (manufacturerName) { // +1 (if)\n  console.log(manufacturerName);\n} else {\n  console.log('Manufacturer name not found');\n}\n```\n\n##### Pitfalls\n\nAs this code is complex, ensure that you have unit tests that cover the code before refactoring.\n\n#### Why is this an issue?\n\nCognitive Complexity is a measure of how hard it is to understand the control flow of a unit of code. Code with high cognitive complexity is hard to read, understand, test, and modify.\n\nAs a rule of thumb, high cognitive complexity is a sign that the code should be refactored into smaller, easier-to-manage pieces.\n\n##### Which syntax in code does impact cognitive complexity score?\n\nHere are the core concepts:\n\n*   **Cognitive complexity is incremented each time the code breaks the normal linear reading flow.**  \n    This concerns, for example, loop structures, conditionals, catches, switches, jumps to labels, and conditions mixing multiple operators.\n*   **Each nesting level increases complexity.**  \n    During code reading, the deeper you go through nested layers, the harder it becomes to keep the context in mind.\n*   **Method calls are free**  \n    A well-picked method name is a summary of multiple lines of code. A reader can first explore a high-level view of what the code is performing then go deeper and deeper by looking at called functions content.  \n    _Note:_ This does not apply to recursive calls, those will increment cognitive score.\n\nThe method of computation is fully detailed in the pdf linked in the resources.\n\nNote that the calculation of cognitive complexity at function level deviates from the documented process. Given the functional nature of JavaScript, nesting functions is a prevalent practice, especially within frameworks like React.js. Consequently, the cognitive complexity of functions remains independent from one another. This means that the complexity of a nesting function does not increase with the complexity of nested functions.\n\n##### What is the potential impact?\n\nDevelopers spend more time reading and understanding code than writing it. High cognitive complexity slows down changes and increases the cost of maintenance.\n\n##### Exceptions\n\nCognitive complexity calculations exclude logical expressions using the `||` and `??` operators.\n\n```\nfunction greet(name) {\n    name = name || 'Guest';\n    console.log('Hello, ' + name + '!');\n}\n```"},{"id":"javascript:S6582","title":"Optional chaining should be preferred","description":"#### How to fix it\n\nReplace with `?.` optional chaining the logical expression that checks for `null`/`undefined` before accessing the property of an object, the element of an array, or calling a function.\n\n##### Noncompliant code example\n\n```\nfunction foo(obj, arr, fn) {\n    if (obj && obj.value) {}\n    if (arr && arr[0])    {}\n    if (fn && fn(42))     {}\n}\n```\n\n##### Compliant solution\n\n```\nfunction foo(obj, arr, fn) {\n    if (obj?.value) {}\n    if (arr?.[0])   {}\n    if (fn?.(42))   {}\n}\n```\n\n#### Why is this an issue?\n\nOptional chaining allows to safely access nested properties or methods of an object without having to check for the existence of each intermediate property manually. It provides a concise and safe way to access nested properties or methods without having to write complex and error-prone `null`/`undefined` checks.\n\nThis rule flags logical operations that can be safely replaced with the `?.` optional chaining operator.\n\n#### References\n\n##### Documentation\n\n*   [typescript-eslint](https://typescript-eslint.io/) - Rule [prefer-optional-chain](https://github.com/typescript-eslint/typescript-eslint/blob/main/packages/eslint-plugin/docs/rules/prefer-optional-chain.mdx)\n*   MDN web docs - [Optional chaining](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Optional_chaining)"},{"id":"javascript:S7780","title":"String literals with escaped backslashes should use `String.raw` template literals","description":"#### Why is this an issue?\n\nString literals with escaped backslashes can be difficult to read and maintain. Each backslash character must be escaped with another backslash, creating sequences like `\\\\` that are hard to interpret at a glance.\n\nThis problem is particularly common when working with:\n\n*   File paths on Windows systems\n*   Regular expression patterns\n*   LaTeX or other markup that uses backslashes\n*   Any string content that naturally contains backslash characters\n\nThe `String.raw` template literal provides a cleaner alternative. It treats backslashes literally without requiring escaping, making the code more readable and less error-prone. The intent becomes clearer, and there’s less chance of accidentally missing or adding extra backslashes during maintenance.\n\n##### What is the potential impact?\n\nUsing escaped backslashes instead of `String.raw` reduces code readability and increases the likelihood of errors when maintaining string literals. While this doesn’t cause runtime issues, it makes the codebase harder to understand and modify correctly.\n\n##### How to fix?\n\nReplace string literals containing escaped backslashes with `String.raw` template literals. The backslashes inside the template literal don’t need to be escaped.\n\n##### Non-compliant code example\n\n```\nconst filePath = \"C:\\\\Users\\\\Documents\\\\file.txt\"; // Noncompliant\n```\n\n##### Compliant code example\n\n```\nconst filePath = String.raw`C:\\Users\\Documents\\file.txt`;\n```\n\n##### Documentation\n\n*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [prefer-string-raw](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/prefer-string-raw.md)\n*   String.raw - MDN Web Docs - [Official documentation for the String.raw template literal tag](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/raw)\n*   Template literals - MDN Web Docs - [Comprehensive guide to template literals in JavaScript](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Template_literals)\n\n#### Overview\n\nAn issue is raised when a string literal contains escaped backslashes (`\\\\`) that could be simplified using `String.raw` template literals."},{"id":"javascript:S8786","title":"Regular expressions should not cause non-linear backtracking","description":"#### Why is this an issue?\n\nRegular expression engines use backtracking to try all possible execution paths when evaluating a pattern against an input. In some cases, this leads to non-linear backtracking where the worst-case evaluation time grows polynomially (e.g., O(n²) or O(n³)) with the input size. While not as severe as catastrophic backtracking, such patterns can significantly degrade application performance when processing large or untrusted inputs.\n\nThis rule reports regular expressions that exhibit non-linear backtracking behavior.\n\n#### Overview\n\nRegular expression engines rely on backtracking to evaluate patterns against input. Certain regex patterns lead to non-linear backtracking, where the evaluation time grows polynomially with input size.\n\n#### How to fix it\n\nTo fix a regular expression with non-linear backtracking, consider the following strategies:\n\n*   Replace `.` with negated character classes to exclude separators where applicable (e.g., `[^,]*` instead of `.*` before `,`).\n*   Use bounded quantifiers such as `{1,5}` to limit repetitions.\n*   Restructure alternations and quantifiers to eliminate ambiguity — avoid patterns where multiple alternatives can match the same character.\n*   JavaScript does not support possessive quantifiers, but atomic grouping can be emulated using lookahead assertions and backreferences.\n*   Use a non-backtracking implementation such as [node-re2](https://github.com/uhop/node-re2/).\n\nThe following examples illustrate two distinct causes of non-linear backtracking. The first shows a pattern that is polynomial when unanchored: without a start anchor, the engine retries the pattern at every position, leading to quadratic evaluation time when there is no match. The second shows ambiguous alternation, which causes quadratic backtracking regardless of anchoring because multiple alternatives can match the same input in different ways.\n\n##### Noncompliant code example\n\n```\n/a+b/.test(input); // Noncompliant - polynomial backtracking when the pattern does not match\n```\n\n```\n/(a|aa)+/.test(input); // Noncompliant - ambiguous alternation causes quadratic backtracking\n```\n\n##### Compliant solution\n\nAdding a start anchor prevents the engine from retrying at every position:\n\n```\n/^a+b/.test(input); // Compliant - anchor eliminates redundant backtracking positions\n```\n\nRestructuring the alternation to eliminate the overlap removes the quadratic behavior:\n\n```\n/a+/.test(input); // Compliant - unambiguous\n```\n\n#### References\n\n##### Articles & blog posts\n\n*   [owasp.org](https://owasp.org/www-community/attacks/Regular_expression_Denial_of_Service_-_ReDoS) - Regular expression Denial of Service - ReDoS\n*   [regular-expressions.info](https://www.regular-expressions.info/catastrophic.html) - Runaway Regular Expressions: Catastrophic Backtracking\n\n##### Related rules\n\n*   [S5852](/coding_rules#rule_key=javascript%3AS5852) - Regular expressions should not cause catastrophic backtracking"}]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [x] [48087a5c-9af7-4239-8721-de33a9616c46] `javascript:S8786` — Simplify this regular expression to reduce its runtime, as it has super-linear performance due to backtracking. (resources/canvas/agendo-work-session/statusLifecycle.js)
- [x] [8eb6a6cb-dd91-4ade-aa58-d095d77a44fc] `javascript:S7780` — \`String.raw\` should be used to avoid escaping \`\\\`. (resources/canvas/agendo-work-session/statusLifecycle.js)
- [x] [a09c24ad-2c02-4aca-a0f2-208369b394e4] `javascript:S3776` — Refactor this function to reduce its Cognitive Complexity from 21 to the 15 allowed. (resources/canvas/agendo-work-session/statusLifecycle.js)
- [x] [af481d33-e6d8-4f64-86e6-c31c33496572] `javascript:S8786` — Simplify this regular expression to reduce its runtime, as it has super-linear performance due to backtracking. (resources/canvas/agendo-work-session/statusLifecycle.js)
- [x] [cd065222-9ac3-47f9-a19f-5f7d2e3b101d] `javascript:S6582` — Prefer using an optional chain expression instead, as it's more concise and easier to read. (resources/canvas/agendo-work-session/statusLifecycle.js)
- [x] [deb97cf9-fa83-4d4b-9d95-14a787864486] `javascript:S1135` — Complete the task associated to this "TODO" comment. (resources/canvas/agendo-work-session/statusLifecycle.js)

### End Findings

- [x] Scan findings are resolved and cleared by the latest scanner results
- [x] Verify changes with local tests


## Work Log

### 2026-12-16T06:34:15.639Z - Scanner import

Scanner findings: 6 resolved, 0 open, 0 unknown. Status changed to completed.

### 2026-12-16T06:07:37.459Z - Scanner import

Scanner findings: 5 resolved, 1 open, 0 unknown.

### 2026-12-16T05:06:05.688Z - Scanner import

Scanner findings: 0 resolved, 6 open, 0 unknown.



### 2026-12-16T05:32:52.544Z

Refactored ensureTag into parseBlockTags/parseTagValues helpers; removed the regex-based YAML list parsing patterns, used String.raw for the dynamic backslash regex, and adopted optional chaining in cancelled-banner metadata. The imported TODO-tag finding is not present in the current statusLifecycle.js text; kept it open pending scanner refresh. Validation: 23 MCP lifecycle tests passed, syntax check and git diff --check passed.

req:sq036-lifecycle-refactor-20261216



### 2026-12-16T06:20:00.275Z

Reworded the reported JSDoc parameter description; the current source contains no separate TODO task to implement. Verification: `npm test` passed (818 passing, 1 pending); canvas/MCP suite passed (628/628); syntax and whitespace checks passed. Scanner status remains unverified.

req:sq036-remediation-20261216


## Resume Context

**Current state:** Reworded the reported JSDoc line, which referred to an optional transition record rather than a pending task. Full `npm test` and canvas/MCP suites pass (818 passing/1 pending and 628/628). No finding is marked clear without a fresh scanner result.

**Next step:** Reconcile the reported finding using a fresh full-project SonarQube analysis.

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-16T06:34:15.639Z. Scanner findings: 6 resolved, 0 open, 0 unknown.
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->

