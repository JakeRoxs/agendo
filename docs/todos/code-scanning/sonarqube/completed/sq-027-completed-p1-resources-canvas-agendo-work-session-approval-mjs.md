---
status: completed
priority: p1
issue_id: "sq-027"
tags: [code-scanning, sonarqube]
dependencies: []
scan_identity: c2274e4c5e9ee3dfc75e6e14d29a81ef4d00dd60e01ef7255c7d690cfa7b21be
scan_source: sonarqube
scan_scope: "sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351"
scan_grouping: file
scan_target: "resources/canvas/agendo-work-session/approval.mjs"
scan_refreshed_at: "2026-12-16T06:34:15.639Z"
scan_analysis_branch: "main"
scan_analyzed_at: "2026-12-16T06:25:47.000Z"
scan_review_required: false
---

# resources/canvas/agendo-work-session/approval.mjs

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-16T06:34:15.639Z

**Branch:** main

**Latest analysis reported by SonarQube:** 2026-12-16T06:25:47.000Z

5 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### File: resources/canvas/agendo-work-session/approval.mjs | Line: not reported

**Rule:** javascript:S3776

**Problem:** Refactor this function to reduce its Cognitive Complexity from 17 to the 15 allowed.

**Severity:** CRITICAL

[View finding 150d0d83-ddff-495d-9ff3-e0c1d9f4b3f9](sonarqube-issue://open?key=150d0d83-ddff-495d-9ff3-e0c1d9f4b3f9&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: resources/canvas/agendo-work-session/approval.mjs | Line: not reported

**Rule:** javascript:S3776

**Problem:** Refactor this function to reduce its Cognitive Complexity from 23 to the 15 allowed.

**Severity:** CRITICAL

[View finding 37f7e67c-e4b8-4532-a3a3-74f40245a590](sonarqube-issue://open?key=37f7e67c-e4b8-4532-a3a3-74f40245a590&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: resources/canvas/agendo-work-session/approval.mjs | Line: not reported

**Rule:** javascript:S3776

**Problem:** Refactor this function to reduce its Cognitive Complexity from 19 to the 15 allowed.

**Severity:** CRITICAL

[View finding 963c4a7f-c4b4-49a9-91c5-a78e9aa7e5f5](sonarqube-issue://open?key=963c4a7f-c4b4-49a9-91c5-a78e9aa7e5f5&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: resources/canvas/agendo-work-session/approval.mjs | Line: not reported

**Rule:** javascript:S7765

**Problem:** Use \`.includes()\` instead of \`.some()\` when checking value existence.

**Severity:** MINOR

[View finding a308971b-d5e1-475f-8e20-1184670f6e0b](sonarqube-issue://open?key=a308971b-d5e1-475f-8e20-1184670f6e0b&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: resources/canvas/agendo-work-session/approval.mjs | Line: not reported

**Rule:** javascript:S4123

**Problem:** This "await" does not apply to a "Promise". Remove it or fix the expression.

**Severity:** CRITICAL

[View finding ab653b8d-389a-49e3-b2e8-aadeb29d3ef7](sonarqube-issue://open?key=ab653b8d-389a-49e3-b2e8-aadeb29d3ef7&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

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

### Rule: "await" should only be used with promises

**Rule ID:** javascript:S4123

#### References

##### Documentation

*   [typescript-eslint](https://typescript-eslint.io/) - Rule [await-thenable](https://github.com/typescript-eslint/typescript-eslint/blob/main/packages/eslint-plugin/docs/rules/await-thenable.mdx)
*   MDN web docs - [await](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/await)
*   MDN web docs - [Promise](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise)
*   MDN web docs - [Conversion to promise](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/await#conversion_to_promise)

#### Why is this an issue?

Promises are objects that represent the eventual completion or failure of an asynchronous operation. They provide a way to handle asynchronous operations in a more organized and manageable manner. To use `await`, you need to ensure that you are calling a function or an expression that returns a promise.

The reason `await` should only be used on a promise is that it expects the operand to be a promise object. When you use `await`, it waits for the promise to be resolved or rejected and then returns the resolved value or throws the rejection reason, respectively. If the operand of `await` is not a promise, awaiting it is redundant and might not have been the developer’s intent.

If you try to use `await` on a non-promise value, such as a regular object or a primitive type, it will not pause the execution of the function because there is no asynchronous behavior involved. Instead, `await` will convert the value to a resolved promise, and waits for it.

```
const x = 42;
await x; // Noncompliant: x is a number, not a promise
```

You should only use `await` on promises because it is designed to handle asynchronous operations and works in conjunction with the Promise API to provide a clean and intuitive way to write asynchronous code in JavaScript.

```
const x = Promise.resolve(42);
await x;
```

When calling a function that returns a promise as the last expression, you might forget to return it, especially if you refactored your code from a single-expression arrow function.

```
function foo() {
  Promise.resolve(42);
}
async function bar() {
  await foo(); // Noncompliant
}
```

Make sure that you return the promise.

```
function foo() {
  return Promise.resolve(42);
}
async function bar() {
  await foo(); // Compliant
}
```

Another common reason for this issue is a mismatch between JSDoc annotations and async function signatures. When a JSDoc `@returns` tag specifies a non-Promise type on an `async` function, the analyzer trusts the annotation and considers the return type to be non-awaitable, even though `async` functions always return a `Promise`.

```
/**
 * @returns {boolean} True if the lock was set successfully.
 */
async function lock() {
  return await someAsyncOperation();
}

async function bar() {
  await lock(); // Noncompliant: JSDoc says lock() returns boolean, not a Promise
}
```

Make sure to wrap the return type in `Promise` to match the `async` function signature.

```
/**
 * @returns {Promise<boolean>} True if the lock was set successfully.
 */
async function lock() {
  return await someAsyncOperation();
}

async function bar() {
  await lock(); // Compliant
}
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

<!-- agendo:scan-snapshot
{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"resources/canvas/agendo-work-session/approval.mjs","version":1,"retrievedAt":"2026-12-16T06:34:15.639Z","analysisBranch":"main","analyzedAt":"2026-12-16T06:25:47.000Z","findings":[{"id":"150d0d83-ddff-495d-9ff3-e0c1d9f4b3f9","rule":"javascript:S3776","severity":"CRITICAL","message":"Refactor this function to reduce its Cognitive Complexity from 17 to the 15 allowed.","path":"resources/canvas/agendo-work-session/approval.mjs","resolved":true,"returned":true},{"id":"37f7e67c-e4b8-4532-a3a3-74f40245a590","rule":"javascript:S3776","severity":"CRITICAL","message":"Refactor this function to reduce its Cognitive Complexity from 23 to the 15 allowed.","path":"resources/canvas/agendo-work-session/approval.mjs","resolved":true,"returned":true},{"id":"963c4a7f-c4b4-49a9-91c5-a78e9aa7e5f5","rule":"javascript:S3776","severity":"CRITICAL","message":"Refactor this function to reduce its Cognitive Complexity from 19 to the 15 allowed.","path":"resources/canvas/agendo-work-session/approval.mjs","resolved":true,"returned":true},{"id":"a308971b-d5e1-475f-8e20-1184670f6e0b","rule":"javascript:S7765","severity":"MINOR","message":"Use `.includes()` instead of `.some()` when checking value existence.","path":"resources/canvas/agendo-work-session/approval.mjs","resolved":true,"returned":true},{"id":"ab653b8d-389a-49e3-b2e8-aadeb29d3ef7","rule":"javascript:S4123","severity":"CRITICAL","message":"This \"await\" does not apply to a \"Promise\". Remove it or fix the expression.","path":"resources/canvas/agendo-work-session/approval.mjs","resolved":true,"returned":true}],"rules":[{"id":"javascript:S3776","title":"Cognitive Complexity of functions should not be too high","description":"#### References\n\n##### Documentation\n\n*   Sonar - [Cognitive Complexity](https://www.sonarsource.com/docs/CognitiveComplexity.pdf)\n\n##### Articles & blog posts\n\n*   Sonar Blog - [5 Clean Code Tips for Reducing Cognitive Complexity](https://www.sonarsource.com/blog/5-clean-code-tips-for-reducing-cognitive-complexity/)\n\n#### Overview\n\nThis rule raises an issue when the code cognitive complexity of a function is above a certain threshold.\n\n#### How to fix it\n\nReducing cognitive complexity can be challenging.  \nHere are a few suggestions:\n\n*   **Extract complex conditions in a new function.**  \n    Mixed operators in condition will increase complexity. Extracting the condition in a new function with an appropriate name will reduce cognitive load.\n*   **Break down large functions.**  \n    Large functions can be hard to understand and maintain. If a function is doing too many things, consider breaking it down into smaller, more manageable functions. Each function should have a single responsibility.\n*   **Avoid deep nesting by returning early.**  \n    To avoid the nesting of conditions, process exceptional cases first and return early.\n*   **Use null-safe operations (if available in the language).**  \n    When available the `.?` or `??` operator replaces multiple tests and simplifies the flow.\n\n**Extraction of a complex condition in a new function.**\n\n##### Noncompliant code example\n\nThe code is using a complex condition and has a cognitive cost of 3.\n\n```\nfunction calculateFinalPrice(user, cart) {\n  let total = calculateTotal(cart);\n  if (user.hasMembership                       // +1 (if)\n    && user.orders > 10                        // +1 (more than one condition)\n    && user.accountActive\n    && !user.hasDiscount\n    || user.orders === 1) {                    // +1 (change of operator in condition)\n      total = applyDiscount(user, total);\n  }\n  return total;\n}\n```\n\n##### Compliant solution\n\nEven if the cognitive complexity of the whole program did not change, it is easier for a reader to understand the code of the `calculateFinalPrice` function, which now only has a cognitive cost of 1.\n\n```\nfunction calculateFinalPrice(user, cart) {\n  let total = calculateTotal(cart);\n  if (isEligibleForDiscount(user)) {       // +1 (if)\n    total = applyDiscount(user, total);\n  }\n  return total;\n}\n\nfunction isEligibleForDiscount(user) {\n  return user.hasMembership\n    && user.orders > 10                     // +1 (more than one condition)\n    && user.accountActive\n    && !user.hasDiscount\n    || user.orders === 1                    // +1 (change of operator in condition)\n}\n```\n\n**Break down large functions.**\n\n##### Noncompliant code example\n\nFor example, consider a function that calculates the total price of a shopping cart, including sales tax and shipping.  \n_Note:_ The code is simplified here, to illustrate the purpose. Please imagine there is more happening in the `for` loops.\n\n```\nfunction calculateTotal(cart) {\n  let total = 0;\n  for (let i = 0; i \u003c cart.length; i++) {       // +1 (for)\n    total += cart[i].price;\n  }\n\n  // calculateSalesTax\n  for (let i = 0; i \u003c cart.length; i++) {       // +1 (for)\n    total += 0.2 * cart[i].price;\n  }\n\n  //calculateShipping\n  total += 5 * cart.length;\n\n  return total;\n}\n```\n\nThis function could be refactored into smaller functions: The complexity is spread over multiple functions and the complex `calculateTotal` has now a complexity score of zero.\n\n##### Compliant solution\n\n```\nfunction calculateTotal(cart) {\n  let total = calculateSubtotal(cart);\n  total += calculateSalesTax(cart);\n  total += calculateShipping(cart);\n  return total;\n}\n\nfunction calculateSubtotal(cart) {\n  let subTotal = 0;\n  for (const item of cart) {        // +1 (for)\n    subTotal += item.price;\n  }\n  return subTotal;\n}\n\nfunction calculateSalesTax(cart) {\n  let salesTax = 0;\n  for (const item of cart) {        // +1 (for)\n    salesTax += 0.2 * item.price;\n  }\n  return salesTax;\n}\n\nfunction calculateShipping(cart) {\n  return 5 * cart.length;\n}\n```\n\n**Avoid deep nesting by returning early.**\n\n##### Noncompliant code example\n\nThe below code has a cognitive complexity of 6.\n\n```\nfunction calculateDiscount(price, user) {\n  if (isEligibleForDiscount(user)) {  // +1 ( if )\n    if (user?.hasMembership) {        // +2 ( nested if )\n      return price * 0.9;\n  } else if (user?.orders === 1 ) {   // +1 ( else )\n          return price * 0.95;\n    } else {                          // +1 ( else )\n      return price;\n    }\n  } else {                            // +1 ( else )\n    return price;\n  }\n}\n```\n\n##### Compliant solution\n\nChecking for the edge case first flattens the `if` statements and reduces the cognitive complexity to 3.\n\n```\nfunction calculateDiscount(price, user) {\n    if (!isEligibleForDiscount(user)) {  // +1 ( if )\n      return price;\n    }\n    if (user?.hasMembership) {           // +1 ( if )\n      return price * 0.9;\n    }\n    if (user?.orders === 1) {            // +1 ( if )\n      return price * 0.95;\n    }\n    return price;\n}\n```\n\n**Use the optional chaining operator to access data.**\n\nIn the below code, the cognitive complexity is increased due to the multiple checks required to access the manufacturer’s name. This can be simplified using the optional chaining operator.\n\n##### Noncompliant code example\n\n```\nlet manufacturerName = null;\n\nif (product && product.details && product.details.manufacturer) { // +1 (if) +1 (multiple condition)\n    manufacturerName = product.details.manufacturer.name;\n}\nif (manufacturerName) { // +1 (if)\n  console.log(manufacturerName);\n} else {\n  console.log('Manufacturer name not found');\n}\n```\n\n##### Compliant solution\n\nThe optional chaining operator will return `undefined` if any reference in the chain is `undefined` or `null`, avoiding multiple checks:\n\n```\nlet manufacturerName = product?.details?.manufacturer?.name;\n\nif (manufacturerName) { // +1 (if)\n  console.log(manufacturerName);\n} else {\n  console.log('Manufacturer name not found');\n}\n```\n\n##### Pitfalls\n\nAs this code is complex, ensure that you have unit tests that cover the code before refactoring.\n\n#### Why is this an issue?\n\nCognitive Complexity is a measure of how hard it is to understand the control flow of a unit of code. Code with high cognitive complexity is hard to read, understand, test, and modify.\n\nAs a rule of thumb, high cognitive complexity is a sign that the code should be refactored into smaller, easier-to-manage pieces.\n\n##### Which syntax in code does impact cognitive complexity score?\n\nHere are the core concepts:\n\n*   **Cognitive complexity is incremented each time the code breaks the normal linear reading flow.**  \n    This concerns, for example, loop structures, conditionals, catches, switches, jumps to labels, and conditions mixing multiple operators.\n*   **Each nesting level increases complexity.**  \n    During code reading, the deeper you go through nested layers, the harder it becomes to keep the context in mind.\n*   **Method calls are free**  \n    A well-picked method name is a summary of multiple lines of code. A reader can first explore a high-level view of what the code is performing then go deeper and deeper by looking at called functions content.  \n    _Note:_ This does not apply to recursive calls, those will increment cognitive score.\n\nThe method of computation is fully detailed in the pdf linked in the resources.\n\nNote that the calculation of cognitive complexity at function level deviates from the documented process. Given the functional nature of JavaScript, nesting functions is a prevalent practice, especially within frameworks like React.js. Consequently, the cognitive complexity of functions remains independent from one another. This means that the complexity of a nesting function does not increase with the complexity of nested functions.\n\n##### What is the potential impact?\n\nDevelopers spend more time reading and understanding code than writing it. High cognitive complexity slows down changes and increases the cost of maintenance.\n\n##### Exceptions\n\nCognitive complexity calculations exclude logical expressions using the `||` and `??` operators.\n\n```\nfunction greet(name) {\n    name = name || 'Guest';\n    console.log('Hello, ' + name + '!');\n}\n```"},{"id":"javascript:S4123","title":"\"await\" should only be used with promises","description":"#### References\n\n##### Documentation\n\n*   [typescript-eslint](https://typescript-eslint.io/) - Rule [await-thenable](https://github.com/typescript-eslint/typescript-eslint/blob/main/packages/eslint-plugin/docs/rules/await-thenable.mdx)\n*   MDN web docs - [await](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/await)\n*   MDN web docs - [Promise](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise)\n*   MDN web docs - [Conversion to promise](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/await#conversion_to_promise)\n\n#### Why is this an issue?\n\nPromises are objects that represent the eventual completion or failure of an asynchronous operation. They provide a way to handle asynchronous operations in a more organized and manageable manner. To use `await`, you need to ensure that you are calling a function or an expression that returns a promise.\n\nThe reason `await` should only be used on a promise is that it expects the operand to be a promise object. When you use `await`, it waits for the promise to be resolved or rejected and then returns the resolved value or throws the rejection reason, respectively. If the operand of `await` is not a promise, awaiting it is redundant and might not have been the developer’s intent.\n\nIf you try to use `await` on a non-promise value, such as a regular object or a primitive type, it will not pause the execution of the function because there is no asynchronous behavior involved. Instead, `await` will convert the value to a resolved promise, and waits for it.\n\n```\nconst x = 42;\nawait x; // Noncompliant: x is a number, not a promise\n```\n\nYou should only use `await` on promises because it is designed to handle asynchronous operations and works in conjunction with the Promise API to provide a clean and intuitive way to write asynchronous code in JavaScript.\n\n```\nconst x = Promise.resolve(42);\nawait x;\n```\n\nWhen calling a function that returns a promise as the last expression, you might forget to return it, especially if you refactored your code from a single-expression arrow function.\n\n```\nfunction foo() {\n  Promise.resolve(42);\n}\nasync function bar() {\n  await foo(); // Noncompliant\n}\n```\n\nMake sure that you return the promise.\n\n```\nfunction foo() {\n  return Promise.resolve(42);\n}\nasync function bar() {\n  await foo(); // Compliant\n}\n```\n\nAnother common reason for this issue is a mismatch between JSDoc annotations and async function signatures. When a JSDoc `@returns` tag specifies a non-Promise type on an `async` function, the analyzer trusts the annotation and considers the return type to be non-awaitable, even though `async` functions always return a `Promise`.\n\n```\n/**\n * @returns {boolean} True if the lock was set successfully.\n */\nasync function lock() {\n  return await someAsyncOperation();\n}\n\nasync function bar() {\n  await lock(); // Noncompliant: JSDoc says lock() returns boolean, not a Promise\n}\n```\n\nMake sure to wrap the return type in `Promise` to match the `async` function signature.\n\n```\n/**\n * @returns {Promise\u003cboolean>} True if the lock was set successfully.\n */\nasync function lock() {\n  return await someAsyncOperation();\n}\n\nasync function bar() {\n  await lock(); // Compliant\n}\n```"},{"id":"javascript:S7765","title":"Existence checks should use \".includes()\" instead of \".indexOf()\" or \".lastIndexOf()\"","description":"#### Why is this an issue?\n\nUsing `.indexOf()` or `.lastIndexOf()` with comparison operators like `!== -1` or `>= 0` to check if an element exists is less readable and semantic than using `.includes()`. The intent is not immediately clear - you need to understand that `-1` means \"not found\" and remember the comparison logic.\n\nThe `.includes()` method was specifically designed for existence checks. It clearly expresses the intent: \"does this array/string include this element?\" This makes code more readable and self-documenting.\n\nSimilarly, using `Array#some()` for simple equality checks is overkill. The `some()` method is designed for complex conditions and predicates. When you only need to check if an element exists, `.includes()` is more appropriate and can be more performant since it doesn’t need to execute a callback function.\n\nUsing the right method for the right purpose makes code more maintainable and easier to understand for other developers.\n\n##### What is the potential impact?\n\nThis issue affects code readability and maintainability. While it doesn’t cause runtime errors, it makes code harder to understand and review. Using inappropriate methods can also have minor performance implications, as `.indexOf()` returns an index that gets discarded, and `Array#some()` executes callback functions unnecessarily.\n\n##### How to fix?\n\nReplace `.indexOf()` comparisons with `.includes()`. Instead of checking if the index is not -1 or greater than -1, directly use `.includes()` to check existence.\n\n##### Non-compliant code example\n\n```\nif (array.indexOf('foo') !== -1) { // Noncompliant\n  // element found\n}\n\nif (string.lastIndexOf('bar') >= 0) { // Noncompliant\n  // element found\n}\n```\n\n##### Compliant code example\n\n```\nif (array.includes('foo')) {\n  // element found\n}\n\nif (string.includes('bar')) {\n  // element found\n}\n```\n\n##### Documentation\n\n*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [prefer-includes](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/prefer-includes.md)\n*   MDN - Array.prototype.includes() - [Official documentation for the Array includes() method](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/includes)\n*   MDN - String.prototype.includes() - [Official documentation for the String includes() method](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/includes)\n*   MDN - Array.prototype.some() - [Official documentation for the Array some() method](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/some)\n\n#### Overview\n\nThis rule raises an issue when `.indexOf()` or `.lastIndexOf()` are used with comparison operators to check element existence, or when `Array#some()` is used for simple equality checks that could be replaced with `.includes()`."}]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"default","branch":null,"snapshot":{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"resources/canvas/agendo-work-session/approval.mjs","version":1,"retrievedAt":"2026-12-16T06:34:15.639Z","analysisBranch":"main","analyzedAt":"2026-12-16T06:25:47.000Z","findings":[{"id":"150d0d83-ddff-495d-9ff3-e0c1d9f4b3f9","rule":"javascript:S3776","severity":"CRITICAL","message":"Refactor this function to reduce its Cognitive Complexity from 17 to the 15 allowed.","path":"resources/canvas/agendo-work-session/approval.mjs","resolved":true,"returned":true},{"id":"37f7e67c-e4b8-4532-a3a3-74f40245a590","rule":"javascript:S3776","severity":"CRITICAL","message":"Refactor this function to reduce its Cognitive Complexity from 23 to the 15 allowed.","path":"resources/canvas/agendo-work-session/approval.mjs","resolved":true,"returned":true},{"id":"963c4a7f-c4b4-49a9-91c5-a78e9aa7e5f5","rule":"javascript:S3776","severity":"CRITICAL","message":"Refactor this function to reduce its Cognitive Complexity from 19 to the 15 allowed.","path":"resources/canvas/agendo-work-session/approval.mjs","resolved":true,"returned":true},{"id":"a308971b-d5e1-475f-8e20-1184670f6e0b","rule":"javascript:S7765","severity":"MINOR","message":"Use `.includes()` instead of `.some()` when checking value existence.","path":"resources/canvas/agendo-work-session/approval.mjs","resolved":true,"returned":true},{"id":"ab653b8d-389a-49e3-b2e8-aadeb29d3ef7","rule":"javascript:S4123","severity":"CRITICAL","message":"This \"await\" does not apply to a \"Promise\". Remove it or fix the expression.","path":"resources/canvas/agendo-work-session/approval.mjs","resolved":true,"returned":true}],"rules":[{"id":"javascript:S3776","title":"Cognitive Complexity of functions should not be too high","description":"#### References\n\n##### Documentation\n\n*   Sonar - [Cognitive Complexity](https://www.sonarsource.com/docs/CognitiveComplexity.pdf)\n\n##### Articles & blog posts\n\n*   Sonar Blog - [5 Clean Code Tips for Reducing Cognitive Complexity](https://www.sonarsource.com/blog/5-clean-code-tips-for-reducing-cognitive-complexity/)\n\n#### Overview\n\nThis rule raises an issue when the code cognitive complexity of a function is above a certain threshold.\n\n#### How to fix it\n\nReducing cognitive complexity can be challenging.  \nHere are a few suggestions:\n\n*   **Extract complex conditions in a new function.**  \n    Mixed operators in condition will increase complexity. Extracting the condition in a new function with an appropriate name will reduce cognitive load.\n*   **Break down large functions.**  \n    Large functions can be hard to understand and maintain. If a function is doing too many things, consider breaking it down into smaller, more manageable functions. Each function should have a single responsibility.\n*   **Avoid deep nesting by returning early.**  \n    To avoid the nesting of conditions, process exceptional cases first and return early.\n*   **Use null-safe operations (if available in the language).**  \n    When available the `.?` or `??` operator replaces multiple tests and simplifies the flow.\n\n**Extraction of a complex condition in a new function.**\n\n##### Noncompliant code example\n\nThe code is using a complex condition and has a cognitive cost of 3.\n\n```\nfunction calculateFinalPrice(user, cart) {\n  let total = calculateTotal(cart);\n  if (user.hasMembership                       // +1 (if)\n    && user.orders \u003e 10                        // +1 (more than one condition)\n    && user.accountActive\n    && !user.hasDiscount\n    || user.orders === 1) {                    // +1 (change of operator in condition)\n      total = applyDiscount(user, total);\n  }\n  return total;\n}\n```\n\n##### Compliant solution\n\nEven if the cognitive complexity of the whole program did not change, it is easier for a reader to understand the code of the `calculateFinalPrice` function, which now only has a cognitive cost of 1.\n\n```\nfunction calculateFinalPrice(user, cart) {\n  let total = calculateTotal(cart);\n  if (isEligibleForDiscount(user)) {       // +1 (if)\n    total = applyDiscount(user, total);\n  }\n  return total;\n}\n\nfunction isEligibleForDiscount(user) {\n  return user.hasMembership\n    && user.orders \u003e 10                     // +1 (more than one condition)\n    && user.accountActive\n    && !user.hasDiscount\n    || user.orders === 1                    // +1 (change of operator in condition)\n}\n```\n\n**Break down large functions.**\n\n##### Noncompliant code example\n\nFor example, consider a function that calculates the total price of a shopping cart, including sales tax and shipping.  \n_Note:_ The code is simplified here, to illustrate the purpose. Please imagine there is more happening in the `for` loops.\n\n```\nfunction calculateTotal(cart) {\n  let total = 0;\n  for (let i = 0; i \u003c cart.length; i++) {       // +1 (for)\n    total += cart[i].price;\n  }\n\n  // calculateSalesTax\n  for (let i = 0; i \u003c cart.length; i++) {       // +1 (for)\n    total += 0.2 * cart[i].price;\n  }\n\n  //calculateShipping\n  total += 5 * cart.length;\n\n  return total;\n}\n```\n\nThis function could be refactored into smaller functions: The complexity is spread over multiple functions and the complex `calculateTotal` has now a complexity score of zero.\n\n##### Compliant solution\n\n```\nfunction calculateTotal(cart) {\n  let total = calculateSubtotal(cart);\n  total += calculateSalesTax(cart);\n  total += calculateShipping(cart);\n  return total;\n}\n\nfunction calculateSubtotal(cart) {\n  let subTotal = 0;\n  for (const item of cart) {        // +1 (for)\n    subTotal += item.price;\n  }\n  return subTotal;\n}\n\nfunction calculateSalesTax(cart) {\n  let salesTax = 0;\n  for (const item of cart) {        // +1 (for)\n    salesTax += 0.2 * item.price;\n  }\n  return salesTax;\n}\n\nfunction calculateShipping(cart) {\n  return 5 * cart.length;\n}\n```\n\n**Avoid deep nesting by returning early.**\n\n##### Noncompliant code example\n\nThe below code has a cognitive complexity of 6.\n\n```\nfunction calculateDiscount(price, user) {\n  if (isEligibleForDiscount(user)) {  // +1 ( if )\n    if (user?.hasMembership) {        // +2 ( nested if )\n      return price * 0.9;\n  } else if (user?.orders === 1 ) {   // +1 ( else )\n          return price * 0.95;\n    } else {                          // +1 ( else )\n      return price;\n    }\n  } else {                            // +1 ( else )\n    return price;\n  }\n}\n```\n\n##### Compliant solution\n\nChecking for the edge case first flattens the `if` statements and reduces the cognitive complexity to 3.\n\n```\nfunction calculateDiscount(price, user) {\n    if (!isEligibleForDiscount(user)) {  // +1 ( if )\n      return price;\n    }\n    if (user?.hasMembership) {           // +1 ( if )\n      return price * 0.9;\n    }\n    if (user?.orders === 1) {            // +1 ( if )\n      return price * 0.95;\n    }\n    return price;\n}\n```\n\n**Use the optional chaining operator to access data.**\n\nIn the below code, the cognitive complexity is increased due to the multiple checks required to access the manufacturer’s name. This can be simplified using the optional chaining operator.\n\n##### Noncompliant code example\n\n```\nlet manufacturerName = null;\n\nif (product && product.details && product.details.manufacturer) { // +1 (if) +1 (multiple condition)\n    manufacturerName = product.details.manufacturer.name;\n}\nif (manufacturerName) { // +1 (if)\n  console.log(manufacturerName);\n} else {\n  console.log('Manufacturer name not found');\n}\n```\n\n##### Compliant solution\n\nThe optional chaining operator will return `undefined` if any reference in the chain is `undefined` or `null`, avoiding multiple checks:\n\n```\nlet manufacturerName = product?.details?.manufacturer?.name;\n\nif (manufacturerName) { // +1 (if)\n  console.log(manufacturerName);\n} else {\n  console.log('Manufacturer name not found');\n}\n```\n\n##### Pitfalls\n\nAs this code is complex, ensure that you have unit tests that cover the code before refactoring.\n\n#### Why is this an issue?\n\nCognitive Complexity is a measure of how hard it is to understand the control flow of a unit of code. Code with high cognitive complexity is hard to read, understand, test, and modify.\n\nAs a rule of thumb, high cognitive complexity is a sign that the code should be refactored into smaller, easier-to-manage pieces.\n\n##### Which syntax in code does impact cognitive complexity score?\n\nHere are the core concepts:\n\n*   **Cognitive complexity is incremented each time the code breaks the normal linear reading flow.**  \n    This concerns, for example, loop structures, conditionals, catches, switches, jumps to labels, and conditions mixing multiple operators.\n*   **Each nesting level increases complexity.**  \n    During code reading, the deeper you go through nested layers, the harder it becomes to keep the context in mind.\n*   **Method calls are free**  \n    A well-picked method name is a summary of multiple lines of code. A reader can first explore a high-level view of what the code is performing then go deeper and deeper by looking at called functions content.  \n    _Note:_ This does not apply to recursive calls, those will increment cognitive score.\n\nThe method of computation is fully detailed in the pdf linked in the resources.\n\nNote that the calculation of cognitive complexity at function level deviates from the documented process. Given the functional nature of JavaScript, nesting functions is a prevalent practice, especially within frameworks like React.js. Consequently, the cognitive complexity of functions remains independent from one another. This means that the complexity of a nesting function does not increase with the complexity of nested functions.\n\n##### What is the potential impact?\n\nDevelopers spend more time reading and understanding code than writing it. High cognitive complexity slows down changes and increases the cost of maintenance.\n\n##### Exceptions\n\nCognitive complexity calculations exclude logical expressions using the `||` and `??` operators.\n\n```\nfunction greet(name) {\n    name = name || 'Guest';\n    console.log('Hello, ' + name + '!');\n}\n```"},{"id":"javascript:S4123","title":"\"await\" should only be used with promises","description":"#### References\n\n##### Documentation\n\n*   [typescript-eslint](https://typescript-eslint.io/) - Rule [await-thenable](https://github.com/typescript-eslint/typescript-eslint/blob/main/packages/eslint-plugin/docs/rules/await-thenable.mdx)\n*   MDN web docs - [await](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/await)\n*   MDN web docs - [Promise](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise)\n*   MDN web docs - [Conversion to promise](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/await#conversion_to_promise)\n\n#### Why is this an issue?\n\nPromises are objects that represent the eventual completion or failure of an asynchronous operation. They provide a way to handle asynchronous operations in a more organized and manageable manner. To use `await`, you need to ensure that you are calling a function or an expression that returns a promise.\n\nThe reason `await` should only be used on a promise is that it expects the operand to be a promise object. When you use `await`, it waits for the promise to be resolved or rejected and then returns the resolved value or throws the rejection reason, respectively. If the operand of `await` is not a promise, awaiting it is redundant and might not have been the developer’s intent.\n\nIf you try to use `await` on a non-promise value, such as a regular object or a primitive type, it will not pause the execution of the function because there is no asynchronous behavior involved. Instead, `await` will convert the value to a resolved promise, and waits for it.\n\n```\nconst x = 42;\nawait x; // Noncompliant: x is a number, not a promise\n```\n\nYou should only use `await` on promises because it is designed to handle asynchronous operations and works in conjunction with the Promise API to provide a clean and intuitive way to write asynchronous code in JavaScript.\n\n```\nconst x = Promise.resolve(42);\nawait x;\n```\n\nWhen calling a function that returns a promise as the last expression, you might forget to return it, especially if you refactored your code from a single-expression arrow function.\n\n```\nfunction foo() {\n  Promise.resolve(42);\n}\nasync function bar() {\n  await foo(); // Noncompliant\n}\n```\n\nMake sure that you return the promise.\n\n```\nfunction foo() {\n  return Promise.resolve(42);\n}\nasync function bar() {\n  await foo(); // Compliant\n}\n```\n\nAnother common reason for this issue is a mismatch between JSDoc annotations and async function signatures. When a JSDoc `@returns` tag specifies a non-Promise type on an `async` function, the analyzer trusts the annotation and considers the return type to be non-awaitable, even though `async` functions always return a `Promise`.\n\n```\n/**\n * @returns {boolean} True if the lock was set successfully.\n */\nasync function lock() {\n  return await someAsyncOperation();\n}\n\nasync function bar() {\n  await lock(); // Noncompliant: JSDoc says lock() returns boolean, not a Promise\n}\n```\n\nMake sure to wrap the return type in `Promise` to match the `async` function signature.\n\n```\n/**\n * @returns {Promise\u003cboolean\u003e} True if the lock was set successfully.\n */\nasync function lock() {\n  return await someAsyncOperation();\n}\n\nasync function bar() {\n  await lock(); // Compliant\n}\n```"},{"id":"javascript:S7765","title":"Existence checks should use \".includes()\" instead of \".indexOf()\" or \".lastIndexOf()\"","description":"#### Why is this an issue?\n\nUsing `.indexOf()` or `.lastIndexOf()` with comparison operators like `!== -1` or `\u003e= 0` to check if an element exists is less readable and semantic than using `.includes()`. The intent is not immediately clear - you need to understand that `-1` means \"not found\" and remember the comparison logic.\n\nThe `.includes()` method was specifically designed for existence checks. It clearly expresses the intent: \"does this array/string include this element?\" This makes code more readable and self-documenting.\n\nSimilarly, using `Array#some()` for simple equality checks is overkill. The `some()` method is designed for complex conditions and predicates. When you only need to check if an element exists, `.includes()` is more appropriate and can be more performant since it doesn’t need to execute a callback function.\n\nUsing the right method for the right purpose makes code more maintainable and easier to understand for other developers.\n\n##### What is the potential impact?\n\nThis issue affects code readability and maintainability. While it doesn’t cause runtime errors, it makes code harder to understand and review. Using inappropriate methods can also have minor performance implications, as `.indexOf()` returns an index that gets discarded, and `Array#some()` executes callback functions unnecessarily.\n\n##### How to fix?\n\nReplace `.indexOf()` comparisons with `.includes()`. Instead of checking if the index is not -1 or greater than -1, directly use `.includes()` to check existence.\n\n##### Non-compliant code example\n\n```\nif (array.indexOf('foo') !== -1) { // Noncompliant\n  // element found\n}\n\nif (string.lastIndexOf('bar') \u003e= 0) { // Noncompliant\n  // element found\n}\n```\n\n##### Compliant code example\n\n```\nif (array.includes('foo')) {\n  // element found\n}\n\nif (string.includes('bar')) {\n  // element found\n}\n```\n\n##### Documentation\n\n*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [prefer-includes](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/prefer-includes.md)\n*   MDN - Array.prototype.includes() - [Official documentation for the Array includes() method](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/includes)\n*   MDN - String.prototype.includes() - [Official documentation for the String includes() method](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/includes)\n*   MDN - Array.prototype.some() - [Official documentation for the Array some() method](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/some)\n\n#### Overview\n\nThis rule raises an issue when `.indexOf()` or `.lastIndexOf()` are used with comparison operators to check element existence, or when `Array#some()` is used for simple equality checks that could be replaced with `.includes()`."}]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [x] [150d0d83-ddff-495d-9ff3-e0c1d9f4b3f9] `javascript:S3776` — Refactor this function to reduce its Cognitive Complexity from 17 to the 15 allowed. (resources/canvas/agendo-work-session/approval.mjs)
- [x] [37f7e67c-e4b8-4532-a3a3-74f40245a590] `javascript:S3776` — Refactor this function to reduce its Cognitive Complexity from 23 to the 15 allowed. (resources/canvas/agendo-work-session/approval.mjs)
- [x] [963c4a7f-c4b4-49a9-91c5-a78e9aa7e5f5] `javascript:S3776` — Refactor this function to reduce its Cognitive Complexity from 19 to the 15 allowed. (resources/canvas/agendo-work-session/approval.mjs)
- [x] [a308971b-d5e1-475f-8e20-1184670f6e0b] `javascript:S7765` — Use \`.includes()\` instead of \`.some()\` when checking value existence. (resources/canvas/agendo-work-session/approval.mjs)
- [x] [ab653b8d-389a-49e3-b2e8-aadeb29d3ef7] `javascript:S4123` — This "await" does not apply to a "Promise". Remove it or fix the expression. (resources/canvas/agendo-work-session/approval.mjs)

### End Findings

- [x] Scan findings are resolved and cleared by the latest scanner results
- [x] Verify changes with local tests


## Work Log

### 2026-12-16T06:34:15.639Z - Scanner import

Scanner findings: 5 resolved, 0 open, 0 unknown. Status changed to completed.

### 2026-12-16T06:07:37.459Z - Scanner import

Scanner findings: 4 resolved, 1 open, 0 unknown.

### 2026-12-16T05:06:05.688Z - Scanner import

Scanner findings: 0 resolved, 4 open, 0 unknown.



### 2026-12-16T05:18:16.744Z

Refactored approval policy/create validation into helpers, replaced the pending-state existence check with includes(), and replaced the flagged await with a promise chain that preserves rejection recording and cleanup semantics. `node --test resources/canvas/agendo-work-session/test/approval.test.mjs resources/canvas/agendo-work-session/test/approval-http.test.mjs` passed (50 tests). Sonar CLI file analysis returned 404; scanner clearance is not confirmed. Biome ignores resources files.

req:2026-12-16-sq027-remediation-v1



### 2026-12-16T06:20:00.267Z

Extracted policy validation into object, automatic-mode, and manual-mode helpers to reduce nested control flow while preserving validation outcomes. Verification: `npm test` passed (818 passing, 1 pending); canvas/MCP suite passed (628/628); syntax checks and `git diff --check` passed. Full-project scan remains unavailable.

req:sq027-remediation-20261216


## Resume Context

**Current state:** Refactored `validatePolicyInput` into focused validation helpers. Full `npm test` and canvas/MCP regression suites pass (818 passing/1 pending and 628/628). The imported scan still records one open issue; local testing does not establish scanner clearance.

**Next step:** Run/import a fresh full-project SonarQube analysis when available and reconcile this todo.

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-16T06:34:15.639Z. Scanner findings: 5 resolved, 0 open, 0 unknown.
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->

