---
status: pending
priority: p1
issue_id: "sq-041"
tags: [code-scanning, sonarqube]
dependencies: []
scan_identity: 270430b3912ee2c36898262ee3febc250c7b2bf7cb32f99cc40009501e578acd
scan_source: sonarqube
scan_scope: "sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351"
scan_grouping: file
scan_target: "scripts/validate-vsix-integrity.mjs"
scan_refreshed_at: "2026-12-31T01:18:24.663Z"
scan_analysis_branch: "main"
scan_analyzed_at: "2026-12-31T01:16:08.000Z"
scan_review_required: true
---

# scripts/validate-vsix-integrity.mjs

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-31T01:18:24.663Z

**Branch:** main

**Latest analysis reported by SonarQube:** 2026-12-31T01:16:08.000Z

9 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### File: scripts/validate-vsix-integrity.mjs | Line: not reported

**Rule:** javascript:S2871

**Problem:** Provide a compare function to avoid sorting elements alphabetically.

**Severity:** CRITICAL

[View finding 04d87497-2ecb-4a92-9a8c-6977fe514f63](sonarqube-issue://open?key=04d87497-2ecb-4a92-9a8c-6977fe514f63&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: scripts/validate-vsix-integrity.mjs | Line: not reported

**Rule:** javascript:S9382

**Problem:** Unexpected \`await\` inside a loop.

**Severity:** MINOR

[View finding 142a53ef-2113-431e-b278-95e6391bc100](sonarqube-issue://open?key=142a53ef-2113-431e-b278-95e6391bc100&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: scripts/validate-vsix-integrity.mjs | Line: not reported

**Rule:** javascript:S8786

**Problem:** Simplify this regular expression to reduce its runtime, as it has super-linear performance due to backtracking.

**Severity:** MAJOR

[View finding 6db9e34d-57c3-48d4-975a-3488b5a2a110](sonarqube-issue://open?key=6db9e34d-57c3-48d4-975a-3488b5a2a110&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: scripts/validate-vsix-integrity.mjs | Line: not reported

**Rule:** javascript:S2871

**Problem:** Provide a compare function that depends on "String.localeCompare", to reliably sort elements alphabetically.

**Severity:** CRITICAL

[View finding 74356cd9-d71f-4076-84aa-06152681278a](sonarqube-issue://open?key=74356cd9-d71f-4076-84aa-06152681278a&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: scripts/validate-vsix-integrity.mjs | Line: not reported

**Rule:** javascript:S3776

**Problem:** Refactor this function to reduce its Cognitive Complexity from 39 to the 15 allowed.

**Severity:** CRITICAL

[View finding a75e9b9c-a6b8-4964-825c-1f72fe623108](sonarqube-issue://open?key=a75e9b9c-a6b8-4964-825c-1f72fe623108&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: scripts/validate-vsix-integrity.mjs | Line: not reported

**Rule:** javascript:S9382

**Problem:** Unexpected \`await\` inside a loop.

**Severity:** MINOR

[View finding aa51a209-9757-43b0-b72b-194f54995377](sonarqube-issue://open?key=aa51a209-9757-43b0-b72b-194f54995377&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: scripts/validate-vsix-integrity.mjs | Line: not reported

**Rule:** javascript:S8786

**Problem:** Simplify this regular expression to reduce its runtime, as it has super-linear performance due to backtracking.

**Severity:** MAJOR

[View finding cc6b6d62-fe71-467b-be65-e3fb35339613](sonarqube-issue://open?key=cc6b6d62-fe71-467b-be65-e3fb35339613&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: scripts/validate-vsix-integrity.mjs | Line: 140

**Rule:** javascript:S3776

**Problem:** Refactor this function to reduce its Cognitive Complexity from 18 to the 15 allowed.

**Severity:** CRITICAL

[View finding ddb45e06-6782-4ae3-8be0-2c50f25bcaa3](sonarqube-issue://open?key=ddb45e06-6782-4ae3-8be0-2c50f25bcaa3&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: scripts/validate-vsix-integrity.mjs | Line: not reported

**Rule:** javascript:S8786

**Problem:** Simplify this regular expression to reduce its runtime, as it has super-linear performance due to backtracking.

**Severity:** MAJOR

[View finding f174ad6a-43c3-40f2-acb4-998b2f174f58](sonarqube-issue://open?key=f174ad6a-43c3-40f2-acb4-998b2f174f58&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

### Rule: "Array.prototype.sort()" and "Array.prototype.toSorted()" should use a compare function

**Rule ID:** javascript:S2871

#### Why is this an issue?

JavaScript provides built-in methods to sort arrays, making it convenient for developers to manipulate data. There are two primary ways to sort an array:

*   `Array.prototype.sort()`: This method sorts the elements of an array in place and returns the sorted array.
*   `Array.prototype.toSorted()`: This method is designed to return a new sorted array, leaving the original array unchanged.

The default sort order is lexicographic (dictionary) order, based on the string representation of the elements. This means that when sorting an array of strings, numbers, or other elements, they are converted to strings and sorted according to their Unicode code points (UTF-16). For most cases, this default behavior is suitable when sorting an array of strings.

However, it’s essential to be aware of potential pitfalls when sorting arrays of non-string elements, particularly numbers. The lexicographic order may not always produce the expected results for numbers:

```
const numbers = [10, 2, 30, 1, 5];
numbers.sort(); // Noncompliant: lexicographic sort
console.log(numbers); // Output: [1, 10, 2, 30, 5]
```

To sort numbers correctly, you must provide a custom comparison function that returns the correct ordering:

```
const numbers = [10, 2, 30, 1, 5];
numbers.sort((a, b) => a - b);
console.log(numbers); // Output: [1, 2, 5, 10, 30]
```

Even to sort strings, the default sort order may give unexpected results. Not only does it not support localization, it also doesn’t fully support Unicode, as it only considers UTF-16 code units. For example, in the code below, `"eΔ"` is surprisingly before and after `"éΔ"`. To guarantee that the sorting is reliable and remains as such in the long run, it is necessary to provide a compare function that is both locale and Unicode aware - typically `String.localeCompare`.

```
const code1 = '\u00e9\u0394'; // "éΔ"
const code2 = '\u0065\u0301\u0394'; // "éΔ" using Unicode combining marks
const code3 = '\u0065\u0394'; // "eΔ"
console.log([code1, code2, code3].sort()); // Noncompliant: ["éΔ", "eΔ", "éΔ"], "eΔ" position is inconsistent
console.log([code1, code2, code3].sort((a, b) => a.localeCompare(b))); // ["eΔ", "éΔ", "éΔ"]
```

##### Exceptions

This rule does not apply when two arrays of primitive values are sorted with the same method and then serialized before an equality or inequality comparison. In patterns such as `JSON.stringify(a.sort()) === JSON.stringify(b.sort())` or `JSON.stringify(a.toSorted()) !== JSON.stringify(b.toSorted())`, sorting is only used to normalize element order before comparing the serialized values.

```
function haveSameElements(left, right) {
  return JSON.stringify(left.sort()) === JSON.stringify(right.sort());
}

function differ(left, right) {
  return JSON.stringify(left.toSorted()) !== JSON.stringify(right.toSorted());
}
```

#### References

##### Documentation

*   MDN web docs - [`Array.prototype.sort()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort)
*   MDN web docs - [`Array.prototype.toSorted()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted)
*   MDN web docs - [`String.prototype.localeCompare()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/localeCompare)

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

### Rule: Promises should not be awaited sequentially in a loop

**Rule ID:** javascript:S9382

#### Overview

This rule raises an issue when a `Promise` is awaited inside a loop body, forcing each iteration’s asynchronous operation to complete before the next one starts.

#### References

##### Documentation

*   [eslint](https://eslint.org) - Rule [no-await-in-loop](https://eslint.org/docs/latest/rules/no-await-in-loop)
*   MDN web docs - [Promise.all()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all)

#### Why is this an issue?

`async`/`await` lets asynchronous operations run concurrently: multiple promises can be created and left pending while other work proceeds, then resolved together once they have all settled.

Awaiting a promise inside a loop breaks this benefit. Each iteration blocks until the previous `await` resolves, so independent asynchronous operations that could run at the same time are instead executed strictly one after another. For `n` iterations that each take roughly the same amount of time, this multiplies the total waiting time by `n` instead of running the operations concurrently.

This pattern also compounds the impact of failures: if an early iteration’s operation fails, none of the later, independent operations even get started, even though they don’t depend on the failed one.

Instead of awaiting each operation before starting the next, start every asynchronous operation first and await them together, for example with `Promise.all()`. This lets the independent operations run concurrently while still giving a single point to retrieve every result or handle a failure.

```
async function fetchAll(urls) {
  const responses = [];
  for (const url of urls) {
    const response = await fetch(url); // Noncompliant: each fetch waits for the previous one to finish
    responses.push(response);
  }
  return responses;
}
```

```
async function fetchAll(urls) {
  const responses = await Promise.all(urls.map(url => fetch(url)));
  return responses;
}
```

##### Exceptions

This rule does not apply to `for await…​of` loops, since consuming an asynchronous iterator one item at a time is the explicit purpose of that construct.

Sequential awaiting is also the correct choice, and an issue raised by this rule can be safely dismissed, when the iterations are not actually independent, for example when:

*   the operation in one iteration needs the result of the previous one,
*   the loop retries an asynchronous operation until it succeeds,
*   the number of concurrent operations must be capped, e.g. to respect a rate limit or avoid exhausting a resource,
*   an external resource must be updated one step at a time and in order.

<!-- agendo:scan-snapshot
{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"scripts/validate-vsix-integrity.mjs","version":1,"retrievedAt":"2026-12-31T01:18:24.663Z","analysisBranch":"main","analyzedAt":"2026-12-31T01:16:08.000Z","findings":[{"id":"04d87497-2ecb-4a92-9a8c-6977fe514f63","rule":"javascript:S2871","severity":"CRITICAL","message":"Provide a compare function to avoid sorting elements alphabetically.","path":"scripts/validate-vsix-integrity.mjs","resolved":true,"returned":true},{"id":"142a53ef-2113-431e-b278-95e6391bc100","rule":"javascript:S9382","severity":"MINOR","message":"Unexpected `await` inside a loop.","path":"scripts/validate-vsix-integrity.mjs","resolved":true,"returned":true},{"id":"6db9e34d-57c3-48d4-975a-3488b5a2a110","rule":"javascript:S8786","severity":"MAJOR","message":"Simplify this regular expression to reduce its runtime, as it has super-linear performance due to backtracking.","path":"scripts/validate-vsix-integrity.mjs","resolved":true,"returned":true},{"id":"74356cd9-d71f-4076-84aa-06152681278a","rule":"javascript:S2871","severity":"CRITICAL","message":"Provide a compare function that depends on \"String.localeCompare\", to reliably sort elements alphabetically.","path":"scripts/validate-vsix-integrity.mjs","resolved":true,"returned":true},{"id":"a75e9b9c-a6b8-4964-825c-1f72fe623108","rule":"javascript:S3776","severity":"CRITICAL","message":"Refactor this function to reduce its Cognitive Complexity from 39 to the 15 allowed.","path":"scripts/validate-vsix-integrity.mjs","resolved":true,"returned":true},{"id":"aa51a209-9757-43b0-b72b-194f54995377","rule":"javascript:S9382","severity":"MINOR","message":"Unexpected `await` inside a loop.","path":"scripts/validate-vsix-integrity.mjs","resolved":true,"returned":true},{"id":"cc6b6d62-fe71-467b-be65-e3fb35339613","rule":"javascript:S8786","severity":"MAJOR","message":"Simplify this regular expression to reduce its runtime, as it has super-linear performance due to backtracking.","path":"scripts/validate-vsix-integrity.mjs","resolved":true,"returned":true},{"id":"ddb45e06-6782-4ae3-8be0-2c50f25bcaa3","rule":"javascript:S3776","severity":"CRITICAL","message":"Refactor this function to reduce its Cognitive Complexity from 18 to the 15 allowed.","path":"scripts/validate-vsix-integrity.mjs","line":140,"resolved":false,"returned":true},{"id":"f174ad6a-43c3-40f2-acb4-998b2f174f58","rule":"javascript:S8786","severity":"MAJOR","message":"Simplify this regular expression to reduce its runtime, as it has super-linear performance due to backtracking.","path":"scripts/validate-vsix-integrity.mjs","resolved":true,"returned":true}],"rules":[{"id":"javascript:S2871","title":"\"Array.prototype.sort()\" and \"Array.prototype.toSorted()\" should use a compare function","description":"#### Why is this an issue?\n\nJavaScript provides built-in methods to sort arrays, making it convenient for developers to manipulate data. There are two primary ways to sort an array:\n\n*   `Array.prototype.sort()`: This method sorts the elements of an array in place and returns the sorted array.\n*   `Array.prototype.toSorted()`: This method is designed to return a new sorted array, leaving the original array unchanged.\n\nThe default sort order is lexicographic (dictionary) order, based on the string representation of the elements. This means that when sorting an array of strings, numbers, or other elements, they are converted to strings and sorted according to their Unicode code points (UTF-16). For most cases, this default behavior is suitable when sorting an array of strings.\n\nHowever, it’s essential to be aware of potential pitfalls when sorting arrays of non-string elements, particularly numbers. The lexicographic order may not always produce the expected results for numbers:\n\n```\nconst numbers = [10, 2, 30, 1, 5];\nnumbers.sort(); // Noncompliant: lexicographic sort\nconsole.log(numbers); // Output: [1, 10, 2, 30, 5]\n```\n\nTo sort numbers correctly, you must provide a custom comparison function that returns the correct ordering:\n\n```\nconst numbers = [10, 2, 30, 1, 5];\nnumbers.sort((a, b) => a - b);\nconsole.log(numbers); // Output: [1, 2, 5, 10, 30]\n```\n\nEven to sort strings, the default sort order may give unexpected results. Not only does it not support localization, it also doesn’t fully support Unicode, as it only considers UTF-16 code units. For example, in the code below, `\"eΔ\"` is surprisingly before and after `\"éΔ\"`. To guarantee that the sorting is reliable and remains as such in the long run, it is necessary to provide a compare function that is both locale and Unicode aware - typically `String.localeCompare`.\n\n```\nconst code1 = '\\u00e9\\u0394'; // \"éΔ\"\nconst code2 = '\\u0065\\u0301\\u0394'; // \"éΔ\" using Unicode combining marks\nconst code3 = '\\u0065\\u0394'; // \"eΔ\"\nconsole.log([code1, code2, code3].sort()); // Noncompliant: [\"éΔ\", \"eΔ\", \"éΔ\"], \"eΔ\" position is inconsistent\nconsole.log([code1, code2, code3].sort((a, b) => a.localeCompare(b))); // [\"eΔ\", \"éΔ\", \"éΔ\"]\n```\n\n##### Exceptions\n\nThis rule does not apply when two arrays of primitive values are sorted with the same method and then serialized before an equality or inequality comparison. In patterns such as `JSON.stringify(a.sort()) === JSON.stringify(b.sort())` or `JSON.stringify(a.toSorted()) !== JSON.stringify(b.toSorted())`, sorting is only used to normalize element order before comparing the serialized values.\n\n```\nfunction haveSameElements(left, right) {\n  return JSON.stringify(left.sort()) === JSON.stringify(right.sort());\n}\n\nfunction differ(left, right) {\n  return JSON.stringify(left.toSorted()) !== JSON.stringify(right.toSorted());\n}\n```\n\n#### References\n\n##### Documentation\n\n*   MDN web docs - [`Array.prototype.sort()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort)\n*   MDN web docs - [`Array.prototype.toSorted()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted)\n*   MDN web docs - [`String.prototype.localeCompare()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/localeCompare)"},{"id":"javascript:S3776","title":"Cognitive Complexity of functions should not be too high","description":"#### References\n\n##### Documentation\n\n*   Sonar - [Cognitive Complexity](https://www.sonarsource.com/docs/CognitiveComplexity.pdf)\n\n##### Articles & blog posts\n\n*   Sonar Blog - [5 Clean Code Tips for Reducing Cognitive Complexity](https://www.sonarsource.com/blog/5-clean-code-tips-for-reducing-cognitive-complexity/)\n\n#### Overview\n\nThis rule raises an issue when the code cognitive complexity of a function is above a certain threshold.\n\n#### How to fix it\n\nReducing cognitive complexity can be challenging.  \nHere are a few suggestions:\n\n*   **Extract complex conditions in a new function.**  \n    Mixed operators in condition will increase complexity. Extracting the condition in a new function with an appropriate name will reduce cognitive load.\n*   **Break down large functions.**  \n    Large functions can be hard to understand and maintain. If a function is doing too many things, consider breaking it down into smaller, more manageable functions. Each function should have a single responsibility.\n*   **Avoid deep nesting by returning early.**  \n    To avoid the nesting of conditions, process exceptional cases first and return early.\n*   **Use null-safe operations (if available in the language).**  \n    When available the `.?` or `??` operator replaces multiple tests and simplifies the flow.\n\n**Extraction of a complex condition in a new function.**\n\n##### Noncompliant code example\n\nThe code is using a complex condition and has a cognitive cost of 3.\n\n```\nfunction calculateFinalPrice(user, cart) {\n  let total = calculateTotal(cart);\n  if (user.hasMembership                       // +1 (if)\n    && user.orders > 10                        // +1 (more than one condition)\n    && user.accountActive\n    && !user.hasDiscount\n    || user.orders === 1) {                    // +1 (change of operator in condition)\n      total = applyDiscount(user, total);\n  }\n  return total;\n}\n```\n\n##### Compliant solution\n\nEven if the cognitive complexity of the whole program did not change, it is easier for a reader to understand the code of the `calculateFinalPrice` function, which now only has a cognitive cost of 1.\n\n```\nfunction calculateFinalPrice(user, cart) {\n  let total = calculateTotal(cart);\n  if (isEligibleForDiscount(user)) {       // +1 (if)\n    total = applyDiscount(user, total);\n  }\n  return total;\n}\n\nfunction isEligibleForDiscount(user) {\n  return user.hasMembership\n    && user.orders > 10                     // +1 (more than one condition)\n    && user.accountActive\n    && !user.hasDiscount\n    || user.orders === 1                    // +1 (change of operator in condition)\n}\n```\n\n**Break down large functions.**\n\n##### Noncompliant code example\n\nFor example, consider a function that calculates the total price of a shopping cart, including sales tax and shipping.  \n_Note:_ The code is simplified here, to illustrate the purpose. Please imagine there is more happening in the `for` loops.\n\n```\nfunction calculateTotal(cart) {\n  let total = 0;\n  for (let i = 0; i \u003c cart.length; i++) {       // +1 (for)\n    total += cart[i].price;\n  }\n\n  // calculateSalesTax\n  for (let i = 0; i \u003c cart.length; i++) {       // +1 (for)\n    total += 0.2 * cart[i].price;\n  }\n\n  //calculateShipping\n  total += 5 * cart.length;\n\n  return total;\n}\n```\n\nThis function could be refactored into smaller functions: The complexity is spread over multiple functions and the complex `calculateTotal` has now a complexity score of zero.\n\n##### Compliant solution\n\n```\nfunction calculateTotal(cart) {\n  let total = calculateSubtotal(cart);\n  total += calculateSalesTax(cart);\n  total += calculateShipping(cart);\n  return total;\n}\n\nfunction calculateSubtotal(cart) {\n  let subTotal = 0;\n  for (const item of cart) {        // +1 (for)\n    subTotal += item.price;\n  }\n  return subTotal;\n}\n\nfunction calculateSalesTax(cart) {\n  let salesTax = 0;\n  for (const item of cart) {        // +1 (for)\n    salesTax += 0.2 * item.price;\n  }\n  return salesTax;\n}\n\nfunction calculateShipping(cart) {\n  return 5 * cart.length;\n}\n```\n\n**Avoid deep nesting by returning early.**\n\n##### Noncompliant code example\n\nThe below code has a cognitive complexity of 6.\n\n```\nfunction calculateDiscount(price, user) {\n  if (isEligibleForDiscount(user)) {  // +1 ( if )\n    if (user?.hasMembership) {        // +2 ( nested if )\n      return price * 0.9;\n  } else if (user?.orders === 1 ) {   // +1 ( else )\n          return price * 0.95;\n    } else {                          // +1 ( else )\n      return price;\n    }\n  } else {                            // +1 ( else )\n    return price;\n  }\n}\n```\n\n##### Compliant solution\n\nChecking for the edge case first flattens the `if` statements and reduces the cognitive complexity to 3.\n\n```\nfunction calculateDiscount(price, user) {\n    if (!isEligibleForDiscount(user)) {  // +1 ( if )\n      return price;\n    }\n    if (user?.hasMembership) {           // +1 ( if )\n      return price * 0.9;\n    }\n    if (user?.orders === 1) {            // +1 ( if )\n      return price * 0.95;\n    }\n    return price;\n}\n```\n\n**Use the optional chaining operator to access data.**\n\nIn the below code, the cognitive complexity is increased due to the multiple checks required to access the manufacturer’s name. This can be simplified using the optional chaining operator.\n\n##### Noncompliant code example\n\n```\nlet manufacturerName = null;\n\nif (product && product.details && product.details.manufacturer) { // +1 (if) +1 (multiple condition)\n    manufacturerName = product.details.manufacturer.name;\n}\nif (manufacturerName) { // +1 (if)\n  console.log(manufacturerName);\n} else {\n  console.log('Manufacturer name not found');\n}\n```\n\n##### Compliant solution\n\nThe optional chaining operator will return `undefined` if any reference in the chain is `undefined` or `null`, avoiding multiple checks:\n\n```\nlet manufacturerName = product?.details?.manufacturer?.name;\n\nif (manufacturerName) { // +1 (if)\n  console.log(manufacturerName);\n} else {\n  console.log('Manufacturer name not found');\n}\n```\n\n##### Pitfalls\n\nAs this code is complex, ensure that you have unit tests that cover the code before refactoring.\n\n#### Why is this an issue?\n\nCognitive Complexity is a measure of how hard it is to understand the control flow of a unit of code. Code with high cognitive complexity is hard to read, understand, test, and modify.\n\nAs a rule of thumb, high cognitive complexity is a sign that the code should be refactored into smaller, easier-to-manage pieces.\n\n##### Which syntax in code does impact cognitive complexity score?\n\nHere are the core concepts:\n\n*   **Cognitive complexity is incremented each time the code breaks the normal linear reading flow.**  \n    This concerns, for example, loop structures, conditionals, catches, switches, jumps to labels, and conditions mixing multiple operators.\n*   **Each nesting level increases complexity.**  \n    During code reading, the deeper you go through nested layers, the harder it becomes to keep the context in mind.\n*   **Method calls are free**  \n    A well-picked method name is a summary of multiple lines of code. A reader can first explore a high-level view of what the code is performing then go deeper and deeper by looking at called functions content.  \n    _Note:_ This does not apply to recursive calls, those will increment cognitive score.\n\nThe method of computation is fully detailed in the pdf linked in the resources.\n\nNote that the calculation of cognitive complexity at function level deviates from the documented process. Given the functional nature of JavaScript, nesting functions is a prevalent practice, especially within frameworks like React.js. Consequently, the cognitive complexity of functions remains independent from one another. This means that the complexity of a nesting function does not increase with the complexity of nested functions.\n\n##### What is the potential impact?\n\nDevelopers spend more time reading and understanding code than writing it. High cognitive complexity slows down changes and increases the cost of maintenance.\n\n##### Exceptions\n\nCognitive complexity calculations exclude logical expressions using the `||` and `??` operators.\n\n```\nfunction greet(name) {\n    name = name || 'Guest';\n    console.log('Hello, ' + name + '!');\n}\n```"},{"id":"javascript:S8786","title":"Regular expressions should not cause non-linear backtracking","description":"#### Why is this an issue?\n\nRegular expression engines use backtracking to try all possible execution paths when evaluating a pattern against an input. In some cases, this leads to non-linear backtracking where the worst-case evaluation time grows polynomially (e.g., O(n²) or O(n³)) with the input size. While not as severe as catastrophic backtracking, such patterns can significantly degrade application performance when processing large or untrusted inputs.\n\nThis rule reports regular expressions that exhibit non-linear backtracking behavior.\n\n#### Overview\n\nRegular expression engines rely on backtracking to evaluate patterns against input. Certain regex patterns lead to non-linear backtracking, where the evaluation time grows polynomially with input size.\n\n#### How to fix it\n\nTo fix a regular expression with non-linear backtracking, consider the following strategies:\n\n*   Replace `.` with negated character classes to exclude separators where applicable (e.g., `[^,]*` instead of `.*` before `,`).\n*   Use bounded quantifiers such as `{1,5}` to limit repetitions.\n*   Restructure alternations and quantifiers to eliminate ambiguity — avoid patterns where multiple alternatives can match the same character.\n*   JavaScript does not support possessive quantifiers, but atomic grouping can be emulated using lookahead assertions and backreferences.\n*   Use a non-backtracking implementation such as [node-re2](https://github.com/uhop/node-re2/).\n\nThe following examples illustrate two distinct causes of non-linear backtracking. The first shows a pattern that is polynomial when unanchored: without a start anchor, the engine retries the pattern at every position, leading to quadratic evaluation time when there is no match. The second shows ambiguous alternation, which causes quadratic backtracking regardless of anchoring because multiple alternatives can match the same input in different ways.\n\n##### Noncompliant code example\n\n```\n/a+b/.test(input); // Noncompliant - polynomial backtracking when the pattern does not match\n```\n\n```\n/(a|aa)+/.test(input); // Noncompliant - ambiguous alternation causes quadratic backtracking\n```\n\n##### Compliant solution\n\nAdding a start anchor prevents the engine from retrying at every position:\n\n```\n/^a+b/.test(input); // Compliant - anchor eliminates redundant backtracking positions\n```\n\nRestructuring the alternation to eliminate the overlap removes the quadratic behavior:\n\n```\n/a+/.test(input); // Compliant - unambiguous\n```\n\n#### References\n\n##### Articles & blog posts\n\n*   [owasp.org](https://owasp.org/www-community/attacks/Regular_expression_Denial_of_Service_-_ReDoS) - Regular expression Denial of Service - ReDoS\n*   [regular-expressions.info](https://www.regular-expressions.info/catastrophic.html) - Runaway Regular Expressions: Catastrophic Backtracking\n\n##### Related rules\n\n*   [S5852](/coding_rules#rule_key=javascript%3AS5852) - Regular expressions should not cause catastrophic backtracking"},{"id":"javascript:S9382","title":"Promises should not be awaited sequentially in a loop","description":"#### Overview\n\nThis rule raises an issue when a `Promise` is awaited inside a loop body, forcing each iteration’s asynchronous operation to complete before the next one starts.\n\n#### References\n\n##### Documentation\n\n*   [eslint](https://eslint.org) - Rule [no-await-in-loop](https://eslint.org/docs/latest/rules/no-await-in-loop)\n*   MDN web docs - [Promise.all()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all)\n\n#### Why is this an issue?\n\n`async`/`await` lets asynchronous operations run concurrently: multiple promises can be created and left pending while other work proceeds, then resolved together once they have all settled.\n\nAwaiting a promise inside a loop breaks this benefit. Each iteration blocks until the previous `await` resolves, so independent asynchronous operations that could run at the same time are instead executed strictly one after another. For `n` iterations that each take roughly the same amount of time, this multiplies the total waiting time by `n` instead of running the operations concurrently.\n\nThis pattern also compounds the impact of failures: if an early iteration’s operation fails, none of the later, independent operations even get started, even though they don’t depend on the failed one.\n\nInstead of awaiting each operation before starting the next, start every asynchronous operation first and await them together, for example with `Promise.all()`. This lets the independent operations run concurrently while still giving a single point to retrieve every result or handle a failure.\n\n```\nasync function fetchAll(urls) {\n  const responses = [];\n  for (const url of urls) {\n    const response = await fetch(url); // Noncompliant: each fetch waits for the previous one to finish\n    responses.push(response);\n  }\n  return responses;\n}\n```\n\n```\nasync function fetchAll(urls) {\n  const responses = await Promise.all(urls.map(url => fetch(url)));\n  return responses;\n}\n```\n\n##### Exceptions\n\nThis rule does not apply to `for await…​of` loops, since consuming an asynchronous iterator one item at a time is the explicit purpose of that construct.\n\nSequential awaiting is also the correct choice, and an issue raised by this rule can be safely dismissed, when the iterations are not actually independent, for example when:\n\n*   the operation in one iteration needs the result of the previous one,\n*   the loop retries an asynchronous operation until it succeeds,\n*   the number of concurrent operations must be capped, e.g. to respect a rate limit or avoid exhausting a resource,\n*   an external resource must be updated one step at a time and in order."}]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"default","branch":null,"snapshot":{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"scripts/validate-vsix-integrity.mjs","version":1,"retrievedAt":"2026-12-31T01:18:24.663Z","analysisBranch":"main","analyzedAt":"2026-12-31T01:16:08.000Z","findings":[{"id":"04d87497-2ecb-4a92-9a8c-6977fe514f63","rule":"javascript:S2871","severity":"CRITICAL","message":"Provide a compare function to avoid sorting elements alphabetically.","path":"scripts/validate-vsix-integrity.mjs","resolved":true,"returned":true},{"id":"142a53ef-2113-431e-b278-95e6391bc100","rule":"javascript:S9382","severity":"MINOR","message":"Unexpected `await` inside a loop.","path":"scripts/validate-vsix-integrity.mjs","resolved":true,"returned":true},{"id":"6db9e34d-57c3-48d4-975a-3488b5a2a110","rule":"javascript:S8786","severity":"MAJOR","message":"Simplify this regular expression to reduce its runtime, as it has super-linear performance due to backtracking.","path":"scripts/validate-vsix-integrity.mjs","resolved":true,"returned":true},{"id":"74356cd9-d71f-4076-84aa-06152681278a","rule":"javascript:S2871","severity":"CRITICAL","message":"Provide a compare function that depends on \"String.localeCompare\", to reliably sort elements alphabetically.","path":"scripts/validate-vsix-integrity.mjs","resolved":true,"returned":true},{"id":"a75e9b9c-a6b8-4964-825c-1f72fe623108","rule":"javascript:S3776","severity":"CRITICAL","message":"Refactor this function to reduce its Cognitive Complexity from 39 to the 15 allowed.","path":"scripts/validate-vsix-integrity.mjs","resolved":true,"returned":true},{"id":"aa51a209-9757-43b0-b72b-194f54995377","rule":"javascript:S9382","severity":"MINOR","message":"Unexpected `await` inside a loop.","path":"scripts/validate-vsix-integrity.mjs","resolved":true,"returned":true},{"id":"cc6b6d62-fe71-467b-be65-e3fb35339613","rule":"javascript:S8786","severity":"MAJOR","message":"Simplify this regular expression to reduce its runtime, as it has super-linear performance due to backtracking.","path":"scripts/validate-vsix-integrity.mjs","resolved":true,"returned":true},{"id":"ddb45e06-6782-4ae3-8be0-2c50f25bcaa3","rule":"javascript:S3776","severity":"CRITICAL","message":"Refactor this function to reduce its Cognitive Complexity from 18 to the 15 allowed.","path":"scripts/validate-vsix-integrity.mjs","line":140,"resolved":false,"returned":true},{"id":"f174ad6a-43c3-40f2-acb4-998b2f174f58","rule":"javascript:S8786","severity":"MAJOR","message":"Simplify this regular expression to reduce its runtime, as it has super-linear performance due to backtracking.","path":"scripts/validate-vsix-integrity.mjs","resolved":true,"returned":true}],"rules":[{"id":"javascript:S2871","title":"\"Array.prototype.sort()\" and \"Array.prototype.toSorted()\" should use a compare function","description":"#### Why is this an issue?\n\nJavaScript provides built-in methods to sort arrays, making it convenient for developers to manipulate data. There are two primary ways to sort an array:\n\n*   `Array.prototype.sort()`: This method sorts the elements of an array in place and returns the sorted array.\n*   `Array.prototype.toSorted()`: This method is designed to return a new sorted array, leaving the original array unchanged.\n\nThe default sort order is lexicographic (dictionary) order, based on the string representation of the elements. This means that when sorting an array of strings, numbers, or other elements, they are converted to strings and sorted according to their Unicode code points (UTF-16). For most cases, this default behavior is suitable when sorting an array of strings.\n\nHowever, it’s essential to be aware of potential pitfalls when sorting arrays of non-string elements, particularly numbers. The lexicographic order may not always produce the expected results for numbers:\n\n```\nconst numbers = [10, 2, 30, 1, 5];\nnumbers.sort(); // Noncompliant: lexicographic sort\nconsole.log(numbers); // Output: [1, 10, 2, 30, 5]\n```\n\nTo sort numbers correctly, you must provide a custom comparison function that returns the correct ordering:\n\n```\nconst numbers = [10, 2, 30, 1, 5];\nnumbers.sort((a, b) =\u003e a - b);\nconsole.log(numbers); // Output: [1, 2, 5, 10, 30]\n```\n\nEven to sort strings, the default sort order may give unexpected results. Not only does it not support localization, it also doesn’t fully support Unicode, as it only considers UTF-16 code units. For example, in the code below, `\"eΔ\"` is surprisingly before and after `\"éΔ\"`. To guarantee that the sorting is reliable and remains as such in the long run, it is necessary to provide a compare function that is both locale and Unicode aware - typically `String.localeCompare`.\n\n```\nconst code1 = '\\u00e9\\u0394'; // \"éΔ\"\nconst code2 = '\\u0065\\u0301\\u0394'; // \"éΔ\" using Unicode combining marks\nconst code3 = '\\u0065\\u0394'; // \"eΔ\"\nconsole.log([code1, code2, code3].sort()); // Noncompliant: [\"éΔ\", \"eΔ\", \"éΔ\"], \"eΔ\" position is inconsistent\nconsole.log([code1, code2, code3].sort((a, b) =\u003e a.localeCompare(b))); // [\"eΔ\", \"éΔ\", \"éΔ\"]\n```\n\n##### Exceptions\n\nThis rule does not apply when two arrays of primitive values are sorted with the same method and then serialized before an equality or inequality comparison. In patterns such as `JSON.stringify(a.sort()) === JSON.stringify(b.sort())` or `JSON.stringify(a.toSorted()) !== JSON.stringify(b.toSorted())`, sorting is only used to normalize element order before comparing the serialized values.\n\n```\nfunction haveSameElements(left, right) {\n  return JSON.stringify(left.sort()) === JSON.stringify(right.sort());\n}\n\nfunction differ(left, right) {\n  return JSON.stringify(left.toSorted()) !== JSON.stringify(right.toSorted());\n}\n```\n\n#### References\n\n##### Documentation\n\n*   MDN web docs - [`Array.prototype.sort()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort)\n*   MDN web docs - [`Array.prototype.toSorted()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/toSorted)\n*   MDN web docs - [`String.prototype.localeCompare()`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/localeCompare)"},{"id":"javascript:S3776","title":"Cognitive Complexity of functions should not be too high","description":"#### References\n\n##### Documentation\n\n*   Sonar - [Cognitive Complexity](https://www.sonarsource.com/docs/CognitiveComplexity.pdf)\n\n##### Articles & blog posts\n\n*   Sonar Blog - [5 Clean Code Tips for Reducing Cognitive Complexity](https://www.sonarsource.com/blog/5-clean-code-tips-for-reducing-cognitive-complexity/)\n\n#### Overview\n\nThis rule raises an issue when the code cognitive complexity of a function is above a certain threshold.\n\n#### How to fix it\n\nReducing cognitive complexity can be challenging.  \nHere are a few suggestions:\n\n*   **Extract complex conditions in a new function.**  \n    Mixed operators in condition will increase complexity. Extracting the condition in a new function with an appropriate name will reduce cognitive load.\n*   **Break down large functions.**  \n    Large functions can be hard to understand and maintain. If a function is doing too many things, consider breaking it down into smaller, more manageable functions. Each function should have a single responsibility.\n*   **Avoid deep nesting by returning early.**  \n    To avoid the nesting of conditions, process exceptional cases first and return early.\n*   **Use null-safe operations (if available in the language).**  \n    When available the `.?` or `??` operator replaces multiple tests and simplifies the flow.\n\n**Extraction of a complex condition in a new function.**\n\n##### Noncompliant code example\n\nThe code is using a complex condition and has a cognitive cost of 3.\n\n```\nfunction calculateFinalPrice(user, cart) {\n  let total = calculateTotal(cart);\n  if (user.hasMembership                       // +1 (if)\n    && user.orders \u003e 10                        // +1 (more than one condition)\n    && user.accountActive\n    && !user.hasDiscount\n    || user.orders === 1) {                    // +1 (change of operator in condition)\n      total = applyDiscount(user, total);\n  }\n  return total;\n}\n```\n\n##### Compliant solution\n\nEven if the cognitive complexity of the whole program did not change, it is easier for a reader to understand the code of the `calculateFinalPrice` function, which now only has a cognitive cost of 1.\n\n```\nfunction calculateFinalPrice(user, cart) {\n  let total = calculateTotal(cart);\n  if (isEligibleForDiscount(user)) {       // +1 (if)\n    total = applyDiscount(user, total);\n  }\n  return total;\n}\n\nfunction isEligibleForDiscount(user) {\n  return user.hasMembership\n    && user.orders \u003e 10                     // +1 (more than one condition)\n    && user.accountActive\n    && !user.hasDiscount\n    || user.orders === 1                    // +1 (change of operator in condition)\n}\n```\n\n**Break down large functions.**\n\n##### Noncompliant code example\n\nFor example, consider a function that calculates the total price of a shopping cart, including sales tax and shipping.  \n_Note:_ The code is simplified here, to illustrate the purpose. Please imagine there is more happening in the `for` loops.\n\n```\nfunction calculateTotal(cart) {\n  let total = 0;\n  for (let i = 0; i \u003c cart.length; i++) {       // +1 (for)\n    total += cart[i].price;\n  }\n\n  // calculateSalesTax\n  for (let i = 0; i \u003c cart.length; i++) {       // +1 (for)\n    total += 0.2 * cart[i].price;\n  }\n\n  //calculateShipping\n  total += 5 * cart.length;\n\n  return total;\n}\n```\n\nThis function could be refactored into smaller functions: The complexity is spread over multiple functions and the complex `calculateTotal` has now a complexity score of zero.\n\n##### Compliant solution\n\n```\nfunction calculateTotal(cart) {\n  let total = calculateSubtotal(cart);\n  total += calculateSalesTax(cart);\n  total += calculateShipping(cart);\n  return total;\n}\n\nfunction calculateSubtotal(cart) {\n  let subTotal = 0;\n  for (const item of cart) {        // +1 (for)\n    subTotal += item.price;\n  }\n  return subTotal;\n}\n\nfunction calculateSalesTax(cart) {\n  let salesTax = 0;\n  for (const item of cart) {        // +1 (for)\n    salesTax += 0.2 * item.price;\n  }\n  return salesTax;\n}\n\nfunction calculateShipping(cart) {\n  return 5 * cart.length;\n}\n```\n\n**Avoid deep nesting by returning early.**\n\n##### Noncompliant code example\n\nThe below code has a cognitive complexity of 6.\n\n```\nfunction calculateDiscount(price, user) {\n  if (isEligibleForDiscount(user)) {  // +1 ( if )\n    if (user?.hasMembership) {        // +2 ( nested if )\n      return price * 0.9;\n  } else if (user?.orders === 1 ) {   // +1 ( else )\n          return price * 0.95;\n    } else {                          // +1 ( else )\n      return price;\n    }\n  } else {                            // +1 ( else )\n    return price;\n  }\n}\n```\n\n##### Compliant solution\n\nChecking for the edge case first flattens the `if` statements and reduces the cognitive complexity to 3.\n\n```\nfunction calculateDiscount(price, user) {\n    if (!isEligibleForDiscount(user)) {  // +1 ( if )\n      return price;\n    }\n    if (user?.hasMembership) {           // +1 ( if )\n      return price * 0.9;\n    }\n    if (user?.orders === 1) {            // +1 ( if )\n      return price * 0.95;\n    }\n    return price;\n}\n```\n\n**Use the optional chaining operator to access data.**\n\nIn the below code, the cognitive complexity is increased due to the multiple checks required to access the manufacturer’s name. This can be simplified using the optional chaining operator.\n\n##### Noncompliant code example\n\n```\nlet manufacturerName = null;\n\nif (product && product.details && product.details.manufacturer) { // +1 (if) +1 (multiple condition)\n    manufacturerName = product.details.manufacturer.name;\n}\nif (manufacturerName) { // +1 (if)\n  console.log(manufacturerName);\n} else {\n  console.log('Manufacturer name not found');\n}\n```\n\n##### Compliant solution\n\nThe optional chaining operator will return `undefined` if any reference in the chain is `undefined` or `null`, avoiding multiple checks:\n\n```\nlet manufacturerName = product?.details?.manufacturer?.name;\n\nif (manufacturerName) { // +1 (if)\n  console.log(manufacturerName);\n} else {\n  console.log('Manufacturer name not found');\n}\n```\n\n##### Pitfalls\n\nAs this code is complex, ensure that you have unit tests that cover the code before refactoring.\n\n#### Why is this an issue?\n\nCognitive Complexity is a measure of how hard it is to understand the control flow of a unit of code. Code with high cognitive complexity is hard to read, understand, test, and modify.\n\nAs a rule of thumb, high cognitive complexity is a sign that the code should be refactored into smaller, easier-to-manage pieces.\n\n##### Which syntax in code does impact cognitive complexity score?\n\nHere are the core concepts:\n\n*   **Cognitive complexity is incremented each time the code breaks the normal linear reading flow.**  \n    This concerns, for example, loop structures, conditionals, catches, switches, jumps to labels, and conditions mixing multiple operators.\n*   **Each nesting level increases complexity.**  \n    During code reading, the deeper you go through nested layers, the harder it becomes to keep the context in mind.\n*   **Method calls are free**  \n    A well-picked method name is a summary of multiple lines of code. A reader can first explore a high-level view of what the code is performing then go deeper and deeper by looking at called functions content.  \n    _Note:_ This does not apply to recursive calls, those will increment cognitive score.\n\nThe method of computation is fully detailed in the pdf linked in the resources.\n\nNote that the calculation of cognitive complexity at function level deviates from the documented process. Given the functional nature of JavaScript, nesting functions is a prevalent practice, especially within frameworks like React.js. Consequently, the cognitive complexity of functions remains independent from one another. This means that the complexity of a nesting function does not increase with the complexity of nested functions.\n\n##### What is the potential impact?\n\nDevelopers spend more time reading and understanding code than writing it. High cognitive complexity slows down changes and increases the cost of maintenance.\n\n##### Exceptions\n\nCognitive complexity calculations exclude logical expressions using the `||` and `??` operators.\n\n```\nfunction greet(name) {\n    name = name || 'Guest';\n    console.log('Hello, ' + name + '!');\n}\n```"},{"id":"javascript:S8786","title":"Regular expressions should not cause non-linear backtracking","description":"#### Why is this an issue?\n\nRegular expression engines use backtracking to try all possible execution paths when evaluating a pattern against an input. In some cases, this leads to non-linear backtracking where the worst-case evaluation time grows polynomially (e.g., O(n²) or O(n³)) with the input size. While not as severe as catastrophic backtracking, such patterns can significantly degrade application performance when processing large or untrusted inputs.\n\nThis rule reports regular expressions that exhibit non-linear backtracking behavior.\n\n#### Overview\n\nRegular expression engines rely on backtracking to evaluate patterns against input. Certain regex patterns lead to non-linear backtracking, where the evaluation time grows polynomially with input size.\n\n#### How to fix it\n\nTo fix a regular expression with non-linear backtracking, consider the following strategies:\n\n*   Replace `.` with negated character classes to exclude separators where applicable (e.g., `[^,]*` instead of `.*` before `,`).\n*   Use bounded quantifiers such as `{1,5}` to limit repetitions.\n*   Restructure alternations and quantifiers to eliminate ambiguity — avoid patterns where multiple alternatives can match the same character.\n*   JavaScript does not support possessive quantifiers, but atomic grouping can be emulated using lookahead assertions and backreferences.\n*   Use a non-backtracking implementation such as [node-re2](https://github.com/uhop/node-re2/).\n\nThe following examples illustrate two distinct causes of non-linear backtracking. The first shows a pattern that is polynomial when unanchored: without a start anchor, the engine retries the pattern at every position, leading to quadratic evaluation time when there is no match. The second shows ambiguous alternation, which causes quadratic backtracking regardless of anchoring because multiple alternatives can match the same input in different ways.\n\n##### Noncompliant code example\n\n```\n/a+b/.test(input); // Noncompliant - polynomial backtracking when the pattern does not match\n```\n\n```\n/(a|aa)+/.test(input); // Noncompliant - ambiguous alternation causes quadratic backtracking\n```\n\n##### Compliant solution\n\nAdding a start anchor prevents the engine from retrying at every position:\n\n```\n/^a+b/.test(input); // Compliant - anchor eliminates redundant backtracking positions\n```\n\nRestructuring the alternation to eliminate the overlap removes the quadratic behavior:\n\n```\n/a+/.test(input); // Compliant - unambiguous\n```\n\n#### References\n\n##### Articles & blog posts\n\n*   [owasp.org](https://owasp.org/www-community/attacks/Regular_expression_Denial_of_Service_-_ReDoS) - Regular expression Denial of Service - ReDoS\n*   [regular-expressions.info](https://www.regular-expressions.info/catastrophic.html) - Runaway Regular Expressions: Catastrophic Backtracking\n\n##### Related rules\n\n*   [S5852](/coding_rules#rule_key=javascript%3AS5852) - Regular expressions should not cause catastrophic backtracking"},{"id":"javascript:S9382","title":"Promises should not be awaited sequentially in a loop","description":"#### Overview\n\nThis rule raises an issue when a `Promise` is awaited inside a loop body, forcing each iteration’s asynchronous operation to complete before the next one starts.\n\n#### References\n\n##### Documentation\n\n*   [eslint](https://eslint.org) - Rule [no-await-in-loop](https://eslint.org/docs/latest/rules/no-await-in-loop)\n*   MDN web docs - [Promise.all()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all)\n\n#### Why is this an issue?\n\n`async`/`await` lets asynchronous operations run concurrently: multiple promises can be created and left pending while other work proceeds, then resolved together once they have all settled.\n\nAwaiting a promise inside a loop breaks this benefit. Each iteration blocks until the previous `await` resolves, so independent asynchronous operations that could run at the same time are instead executed strictly one after another. For `n` iterations that each take roughly the same amount of time, this multiplies the total waiting time by `n` instead of running the operations concurrently.\n\nThis pattern also compounds the impact of failures: if an early iteration’s operation fails, none of the later, independent operations even get started, even though they don’t depend on the failed one.\n\nInstead of awaiting each operation before starting the next, start every asynchronous operation first and await them together, for example with `Promise.all()`. This lets the independent operations run concurrently while still giving a single point to retrieve every result or handle a failure.\n\n```\nasync function fetchAll(urls) {\n  const responses = [];\n  for (const url of urls) {\n    const response = await fetch(url); // Noncompliant: each fetch waits for the previous one to finish\n    responses.push(response);\n  }\n  return responses;\n}\n```\n\n```\nasync function fetchAll(urls) {\n  const responses = await Promise.all(urls.map(url =\u003e fetch(url)));\n  return responses;\n}\n```\n\n##### Exceptions\n\nThis rule does not apply to `for await…​of` loops, since consuming an asynchronous iterator one item at a time is the explicit purpose of that construct.\n\nSequential awaiting is also the correct choice, and an issue raised by this rule can be safely dismissed, when the iterations are not actually independent, for example when:\n\n*   the operation in one iteration needs the result of the previous one,\n*   the loop retries an asynchronous operation until it succeeds,\n*   the number of concurrent operations must be capped, e.g. to respect a rate limit or avoid exhausting a resource,\n*   an external resource must be updated one step at a time and in order."}]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [x] [04d87497-2ecb-4a92-9a8c-6977fe514f63] `javascript:S2871` — Provide a compare function to avoid sorting elements alphabetically. (scripts/validate-vsix-integrity.mjs)
- [x] [142a53ef-2113-431e-b278-95e6391bc100] `javascript:S9382` — Unexpected \`await\` inside a loop. (scripts/validate-vsix-integrity.mjs)
- [x] [6db9e34d-57c3-48d4-975a-3488b5a2a110] `javascript:S8786` — Simplify this regular expression to reduce its runtime, as it has super-linear performance due to backtracking. (scripts/validate-vsix-integrity.mjs)
- [x] [74356cd9-d71f-4076-84aa-06152681278a] `javascript:S2871` — Provide a compare function that depends on "String.localeCompare", to reliably sort elements alphabetically. (scripts/validate-vsix-integrity.mjs)
- [x] [a75e9b9c-a6b8-4964-825c-1f72fe623108] `javascript:S3776` — Refactor this function to reduce its Cognitive Complexity from 39 to the 15 allowed. (scripts/validate-vsix-integrity.mjs)
- [x] [aa51a209-9757-43b0-b72b-194f54995377] `javascript:S9382` — Unexpected \`await\` inside a loop. (scripts/validate-vsix-integrity.mjs)
- [x] [cc6b6d62-fe71-467b-be65-e3fb35339613] `javascript:S8786` — Simplify this regular expression to reduce its runtime, as it has super-linear performance due to backtracking. (scripts/validate-vsix-integrity.mjs)
- [ ] [ddb45e06-6782-4ae3-8be0-2c50f25bcaa3] `javascript:S3776` — Refactor this function to reduce its Cognitive Complexity from 18 to the 15 allowed. (scripts/validate-vsix-integrity.mjs:140)
- [x] [f174ad6a-43c3-40f2-acb4-998b2f174f58] `javascript:S8786` — Simplify this regular expression to reduce its runtime, as it has super-linear performance due to backtracking. (scripts/validate-vsix-integrity.mjs)

### End Findings

- [ ] Scan findings are resolved and cleared by the latest scanner results
- [ ] Verify changes with local tests


## Work Log

### 2026-12-31T01:18:24.663Z - Scanner import

Scanner findings: 8 resolved, 1 open, 0 unknown.

### 2026-12-31T01:03:27.041Z - Scanner import

Scanner findings: 7 resolved, 1 open, 0 unknown.

### 2026-12-31T00:30:12.154Z - Scanner import

Scanner findings: 0 resolved, 7 open, 0 unknown.


## Resume Context

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-31T01:18:24.663Z. Scanner findings: 8 resolved, 1 open, 0 unknown.
**Next step:** Verify the remaining findings against the scanner before completing this todo.
<!-- agendo:scan-resume:end -->

