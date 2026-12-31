---
status: completed
priority: p1
issue_id: "sq-025"
tags: [code-scanning, sonarqube]
dependencies: []
scan_identity: 7bf3d3cd1975cedc10602bbbea4a8ec3d6d88b978fee693fa96322c99c14b3f6
scan_source: sonarqube
scan_scope: "sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351"
scan_grouping: file
scan_target: "src/todos/fossaApi.ts"
scan_refreshed_at: "2026-12-15T00:24:16.807Z"
scan_analysis_branch: "main"
scan_analyzed_at: "2026-12-15T00:06:49.000Z"
scan_review_required: false
---

# src/todos/fossaApi.ts

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-15T00:24:16.807Z

**Branch:** main

**Latest analysis reported by SonarQube:** 2026-12-15T00:06:49.000Z

7 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### File: src/todos/fossaApi.ts | Line: not reported

**Rule:** typescript:S6606

**Problem:** Prefer using nullish coalescing operator (\`??=\`) instead of an assignment expression, as it is simpler to read.

**Severity:** MINOR

[View finding 0c56059b-6585-4a2d-9bc7-f513883a00eb](sonarqube-issue://open?key=0c56059b-6585-4a2d-9bc7-f513883a00eb&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: src/todos/fossaApi.ts | Line: not reported

**Rule:** typescript:S3776

**Problem:** Refactor this function to reduce its Cognitive Complexity from 34 to the 15 allowed.

**Severity:** CRITICAL

[View finding 0ce145a9-dc46-4c4d-828a-a2f33f3fb9db](sonarqube-issue://open?key=0ce145a9-dc46-4c4d-828a-a2f33f3fb9db&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: src/todos/fossaApi.ts | Line: not reported

**Rule:** typescript:S4624

**Problem:** Refactor this code to not use nested template literals.

**Severity:** MAJOR

[View finding 467a0f36-03b6-48d6-a012-5e712e8b13d3](sonarqube-issue://open?key=467a0f36-03b6-48d6-a012-5e712e8b13d3&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: src/todos/fossaApi.ts | Line: not reported

**Rule:** typescript:S3358

**Problem:** Extract this nested ternary operation into an independent statement.

**Severity:** MAJOR

[View finding 4c8e2e30-55c2-4eef-8c91-e4a145358618](sonarqube-issue://open?key=4c8e2e30-55c2-4eef-8c91-e4a145358618&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: src/todos/fossaApi.ts | Line: not reported

**Rule:** typescript:S3776

**Problem:** Refactor this function to reduce its Cognitive Complexity from 24 to the 15 allowed.

**Severity:** CRITICAL

[View finding 95550948-6cfb-4291-996b-3191097de5ac](sonarqube-issue://open?key=95550948-6cfb-4291-996b-3191097de5ac&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: src/todos/fossaApi.ts | Line: not reported

**Rule:** typescript:S6959

**Problem:** Add an initial value to this "reduce()" call.

**Severity:** MAJOR

[View finding bca2f49d-3b56-493f-838b-a4574a7cc9ec](sonarqube-issue://open?key=bca2f49d-3b56-493f-838b-a4574a7cc9ec&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: src/todos/fossaApi.ts | Line: not reported

**Rule:** typescript:S4624

**Problem:** Refactor this code to not use nested template literals.

**Severity:** MAJOR

[View finding dba1f6bb-c4cf-440b-a4b4-13d636a6a9fb](sonarqube-issue://open?key=dba1f6bb-c4cf-440b-a4b4-13d636a6a9fb&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

### Rule: Ternary operators should not be nested

**Rule ID:** typescript:S3358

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

### Rule: Cognitive Complexity of functions should not be too high

**Rule ID:** typescript:S3776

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

### Rule: Template literals should not be nested

**Rule ID:** typescript:S4624

#### References

##### Documentation

*   MDN web docs - [Template literals (Template strings)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Template_literals)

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

### Rule: Nullish coalescing should be preferred

**Rule ID:** typescript:S6606

#### How to fix it

Rewrite the logical expression `||` using `??` on the unchecked operands.

##### Noncompliant code example

```
function either(x: number | undefined, y: number) {
  return x || y;
}
```

##### Compliant solution

```
function either(x: number | undefined, y: number) {
  return x ?? y;
}
```

##### Noncompliant code example

```
function either(x: number | undefined, y: number) {
  return x !== undefined ? x : y;
}
```

##### Compliant solution

```
function either(x: number | undefined, y: number) {
  return x ?? y;
}
```

#### Why is this an issue?

The nullish coalescing operator `??` allows providing a default value when dealing with `null` or `undefined`. It only coalesces when the original value is `null` or `undefined`. Therefore, it is safer and shorter than relying upon chaining logical `||` expressions or testing against `null` or `undefined` explicitly.

This rule reports when disjunctions (`||`) and conditionals (`?`) can be safely replaced with coalescing (`??`).

The TSConfig needs to set `strictNullChecks` to `true` for the rule to work properly.

#### References

##### Documentation

*   [typescript-eslint](https://typescript-eslint.io/) - Rule [prefer-nullish-coalescing](https://github.com/typescript-eslint/typescript-eslint/blob/main/packages/eslint-plugin/docs/rules/prefer-nullish-coalescing.mdx)
*   [MDN - Nullish coalescing](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Nullish_coalescing)

### Rule: "Array.reduce()" calls should include an initial value

**Rule ID:** typescript:S6959

#### Why is this an issue?

The `Array.prototype.reduce()` method in JavaScript is used to apply a function against an accumulator and each element in the array (from left to right) to reduce it to a single output value. It is a convenient method that can simplify logic in your code.

However, it’s important to always provide an initial value as the second argument to `reduce()`. The initial value is used as the first argument to the first call of the callback function. If no initial value is supplied, JavaScript will use the first element of the array as the initial accumulator value and start iterating at the second element.

This can lead to runtime errors if the array is empty, as `reduce()` will throw a TypeError.

```
function sum(xs) {
  return xs.reduce((acc, current) => acc + current); // Noncompliant
}
console.log(sum([1, 2, 3, 4, 5])); // Prints 15
console.log(sum([])); // TypeError: Reduce of empty array with no initial value
```

To fix this, always provide an initial value as the second argument to `reduce()`.

```
function sum(xs) {
  return xs.reduce((acc, current) => acc + current, 0);
}
console.log(sum([1, 2, 3, 4, 5])); // Prints 15
console.log(sum([])); // Prints 0
```

#### References

##### Documentation

*   MDN web docs - [Array.prototype.reduce()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce)
*   MDN web docs - [TypeError: Reduce of empty array with no initial value](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Errors/Reduce_of_empty_array_with_no_initial_value)

<!-- agendo:scan-snapshot
{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"src/todos/fossaApi.ts","version":1,"retrievedAt":"2026-12-15T00:24:16.807Z","analysisBranch":"main","analyzedAt":"2026-12-15T00:06:49.000Z","findings":[{"id":"0c56059b-6585-4a2d-9bc7-f513883a00eb","rule":"typescript:S6606","severity":"MINOR","message":"Prefer using nullish coalescing operator (`??=`) instead of an assignment expression, as it is simpler to read.","path":"src/todos/fossaApi.ts","resolved":true,"returned":true},{"id":"0ce145a9-dc46-4c4d-828a-a2f33f3fb9db","rule":"typescript:S3776","severity":"CRITICAL","message":"Refactor this function to reduce its Cognitive Complexity from 34 to the 15 allowed.","path":"src/todos/fossaApi.ts","resolved":true,"returned":true},{"id":"467a0f36-03b6-48d6-a012-5e712e8b13d3","rule":"typescript:S4624","severity":"MAJOR","message":"Refactor this code to not use nested template literals.","path":"src/todos/fossaApi.ts","resolved":true,"returned":true},{"id":"4c8e2e30-55c2-4eef-8c91-e4a145358618","rule":"typescript:S3358","severity":"MAJOR","message":"Extract this nested ternary operation into an independent statement.","path":"src/todos/fossaApi.ts","resolved":true,"returned":true},{"id":"95550948-6cfb-4291-996b-3191097de5ac","rule":"typescript:S3776","severity":"CRITICAL","message":"Refactor this function to reduce its Cognitive Complexity from 24 to the 15 allowed.","path":"src/todos/fossaApi.ts","resolved":true,"returned":true},{"id":"bca2f49d-3b56-493f-838b-a4574a7cc9ec","rule":"typescript:S6959","severity":"MAJOR","message":"Add an initial value to this \"reduce()\" call.","path":"src/todos/fossaApi.ts","resolved":true,"returned":true},{"id":"dba1f6bb-c4cf-440b-a4b4-13d636a6a9fb","rule":"typescript:S4624","severity":"MAJOR","message":"Refactor this code to not use nested template literals.","path":"src/todos/fossaApi.ts","resolved":true,"returned":true}],"rules":[{"id":"typescript:S3358","title":"Ternary operators should not be nested","description":"#### Why is this an issue?\n\nNested ternaries are hard to read and can make the order of operations complex to understand.\n\n```\nfunction getReadableStatus(job) {\n  return job.isRunning() ? \"Running\" : job.hasErrors() ? \"Failed\" : \"Succeeded \";  // Noncompliant\n}\n```\n\nInstead, use another line to express the nested operation in a separate statement.\n\n```\nfunction getReadableStatus(job) {\n  if (job.isRunning()) {\n    return \"Running\";\n  }\n  return job.hasErrors() ? \"Failed\" : \"Succeeded\";\n}\n```\n\n##### Exceptions\n\nThis rule does not apply in JSX expressions to support conditional rendering and conditional attributes as long as the nesting happens in separate JSX expression containers, i.e. JSX elements embedding JavaScript code, as shown below:\n\n```\nreturn (\n\u003c>\n  {isLoading ? (\n    \u003cLoader active />\n  ) : (\n    \u003cPanel label={isEditing ? 'Open' : 'Not open'}>\n      \u003ca>{isEditing ? 'Close now' : 'Start now'}\u003c/a>\n      \u003cCheckbox onClick={!saving ? setSaving(saving => !saving) : null} />\n    \u003c/Panel>\n  )}\n\u003c/>\n);\n```\n\nIf you have nested ternaries in the same JSX expression container, refactor your logic into a separate function like that:\n\n```\nfunction myComponent(condition) {\n  if (condition \u003c 0) {\n    return '\u003cDownSign>it is negative\u003c/DownSign>';\n  } else if (condition > 0) {\n    return '\u003cUpSign>it is positive\u003c/UpSign>';\n  } else {\n    return '\u003cBarSign>it is zero\u003c/BarSign>';\n  }\n}\n\nreturn (\n  {myComponent(foo)}\n);\n```\n\n#### References\n\n##### Articles & blog posts\n\n*   Sonar - [Stop nesting ternaries in JavaScript](https://www.sonarsource.com/blog/stop-nesting-ternaries-javascript/)"},{"id":"typescript:S3776","title":"Cognitive Complexity of functions should not be too high","description":"#### References\n\n##### Documentation\n\n*   Sonar - [Cognitive Complexity](https://www.sonarsource.com/docs/CognitiveComplexity.pdf)\n\n##### Articles & blog posts\n\n*   Sonar Blog - [5 Clean Code Tips for Reducing Cognitive Complexity](https://www.sonarsource.com/blog/5-clean-code-tips-for-reducing-cognitive-complexity/)\n\n#### Overview\n\nThis rule raises an issue when the code cognitive complexity of a function is above a certain threshold.\n\n#### How to fix it\n\nReducing cognitive complexity can be challenging.  \nHere are a few suggestions:\n\n*   **Extract complex conditions in a new function.**  \n    Mixed operators in condition will increase complexity. Extracting the condition in a new function with an appropriate name will reduce cognitive load.\n*   **Break down large functions.**  \n    Large functions can be hard to understand and maintain. If a function is doing too many things, consider breaking it down into smaller, more manageable functions. Each function should have a single responsibility.\n*   **Avoid deep nesting by returning early.**  \n    To avoid the nesting of conditions, process exceptional cases first and return early.\n*   **Use null-safe operations (if available in the language).**  \n    When available the `.?` or `??` operator replaces multiple tests and simplifies the flow.\n\n**Extraction of a complex condition in a new function.**\n\n##### Noncompliant code example\n\nThe code is using a complex condition and has a cognitive cost of 3.\n\n```\nfunction calculateFinalPrice(user, cart) {\n  let total = calculateTotal(cart);\n  if (user.hasMembership                       // +1 (if)\n    && user.orders > 10                        // +1 (more than one condition)\n    && user.accountActive\n    && !user.hasDiscount\n    || user.orders === 1) {                    // +1 (change of operator in condition)\n      total = applyDiscount(user, total);\n  }\n  return total;\n}\n```\n\n##### Compliant solution\n\nEven if the cognitive complexity of the whole program did not change, it is easier for a reader to understand the code of the `calculateFinalPrice` function, which now only has a cognitive cost of 1.\n\n```\nfunction calculateFinalPrice(user, cart) {\n  let total = calculateTotal(cart);\n  if (isEligibleForDiscount(user)) {       // +1 (if)\n    total = applyDiscount(user, total);\n  }\n  return total;\n}\n\nfunction isEligibleForDiscount(user) {\n  return user.hasMembership\n    && user.orders > 10                     // +1 (more than one condition)\n    && user.accountActive\n    && !user.hasDiscount\n    || user.orders === 1                    // +1 (change of operator in condition)\n}\n```\n\n**Break down large functions.**\n\n##### Noncompliant code example\n\nFor example, consider a function that calculates the total price of a shopping cart, including sales tax and shipping.  \n_Note:_ The code is simplified here, to illustrate the purpose. Please imagine there is more happening in the `for` loops.\n\n```\nfunction calculateTotal(cart) {\n  let total = 0;\n  for (let i = 0; i \u003c cart.length; i++) {       // +1 (for)\n    total += cart[i].price;\n  }\n\n  // calculateSalesTax\n  for (let i = 0; i \u003c cart.length; i++) {       // +1 (for)\n    total += 0.2 * cart[i].price;\n  }\n\n  //calculateShipping\n  total += 5 * cart.length;\n\n  return total;\n}\n```\n\nThis function could be refactored into smaller functions: The complexity is spread over multiple functions and the complex `calculateTotal` has now a complexity score of zero.\n\n##### Compliant solution\n\n```\nfunction calculateTotal(cart) {\n  let total = calculateSubtotal(cart);\n  total += calculateSalesTax(cart);\n  total += calculateShipping(cart);\n  return total;\n}\n\nfunction calculateSubtotal(cart) {\n  let subTotal = 0;\n  for (const item of cart) {        // +1 (for)\n    subTotal += item.price;\n  }\n  return subTotal;\n}\n\nfunction calculateSalesTax(cart) {\n  let salesTax = 0;\n  for (const item of cart) {        // +1 (for)\n    salesTax += 0.2 * item.price;\n  }\n  return salesTax;\n}\n\nfunction calculateShipping(cart) {\n  return 5 * cart.length;\n}\n```\n\n**Avoid deep nesting by returning early.**\n\n##### Noncompliant code example\n\nThe below code has a cognitive complexity of 6.\n\n```\nfunction calculateDiscount(price, user) {\n  if (isEligibleForDiscount(user)) {  // +1 ( if )\n    if (user?.hasMembership) {        // +2 ( nested if )\n      return price * 0.9;\n  } else if (user?.orders === 1 ) {   // +1 ( else )\n          return price * 0.95;\n    } else {                          // +1 ( else )\n      return price;\n    }\n  } else {                            // +1 ( else )\n    return price;\n  }\n}\n```\n\n##### Compliant solution\n\nChecking for the edge case first flattens the `if` statements and reduces the cognitive complexity to 3.\n\n```\nfunction calculateDiscount(price, user) {\n    if (!isEligibleForDiscount(user)) {  // +1 ( if )\n      return price;\n    }\n    if (user?.hasMembership) {           // +1 ( if )\n      return price * 0.9;\n    }\n    if (user?.orders === 1) {            // +1 ( if )\n      return price * 0.95;\n    }\n    return price;\n}\n```\n\n**Use the optional chaining operator to access data.**\n\nIn the below code, the cognitive complexity is increased due to the multiple checks required to access the manufacturer’s name. This can be simplified using the optional chaining operator.\n\n##### Noncompliant code example\n\n```\nlet manufacturerName = null;\n\nif (product && product.details && product.details.manufacturer) { // +1 (if) +1 (multiple condition)\n    manufacturerName = product.details.manufacturer.name;\n}\nif (manufacturerName) { // +1 (if)\n  console.log(manufacturerName);\n} else {\n  console.log('Manufacturer name not found');\n}\n```\n\n##### Compliant solution\n\nThe optional chaining operator will return `undefined` if any reference in the chain is `undefined` or `null`, avoiding multiple checks:\n\n```\nlet manufacturerName = product?.details?.manufacturer?.name;\n\nif (manufacturerName) { // +1 (if)\n  console.log(manufacturerName);\n} else {\n  console.log('Manufacturer name not found');\n}\n```\n\n##### Pitfalls\n\nAs this code is complex, ensure that you have unit tests that cover the code before refactoring.\n\n#### Why is this an issue?\n\nCognitive Complexity is a measure of how hard it is to understand the control flow of a unit of code. Code with high cognitive complexity is hard to read, understand, test, and modify.\n\nAs a rule of thumb, high cognitive complexity is a sign that the code should be refactored into smaller, easier-to-manage pieces.\n\n##### Which syntax in code does impact cognitive complexity score?\n\nHere are the core concepts:\n\n*   **Cognitive complexity is incremented each time the code breaks the normal linear reading flow.**  \n    This concerns, for example, loop structures, conditionals, catches, switches, jumps to labels, and conditions mixing multiple operators.\n*   **Each nesting level increases complexity.**  \n    During code reading, the deeper you go through nested layers, the harder it becomes to keep the context in mind.\n*   **Method calls are free**  \n    A well-picked method name is a summary of multiple lines of code. A reader can first explore a high-level view of what the code is performing then go deeper and deeper by looking at called functions content.  \n    _Note:_ This does not apply to recursive calls, those will increment cognitive score.\n\nThe method of computation is fully detailed in the pdf linked in the resources.\n\nNote that the calculation of cognitive complexity at function level deviates from the documented process. Given the functional nature of JavaScript, nesting functions is a prevalent practice, especially within frameworks like React.js. Consequently, the cognitive complexity of functions remains independent from one another. This means that the complexity of a nesting function does not increase with the complexity of nested functions.\n\n##### What is the potential impact?\n\nDevelopers spend more time reading and understanding code than writing it. High cognitive complexity slows down changes and increases the cost of maintenance.\n\n##### Exceptions\n\nCognitive complexity calculations exclude logical expressions using the `||` and `??` operators.\n\n```\nfunction greet(name) {\n    name = name || 'Guest';\n    console.log('Hello, ' + name + '!');\n}\n```"},{"id":"typescript:S4624","title":"Template literals should not be nested","description":"#### References\n\n##### Documentation\n\n*   MDN web docs - [Template literals (Template strings)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Template_literals)\n\n#### Why is this an issue?\n\nTemplate literals, also known as template strings, allow for string interpolation and multiline strings in JavaScript. They provide a more convenient and flexible way to work with strings compared to traditional string concatenation or manipulation.\n\nTemplate literals are delimited with the backtick ``(`)`` character. They are a convenient way to include variables or expressions within a string using placeholders `` `${expression}` `` in the string and evaluate them dynamically.\n\nHowever, nesting template literals can make the code less readable. With each nested template literal, the code becomes more complex and harder to understand. It can be challenging to keep track of the opening and closing backticks and properly escape characters if needed.\n\n```\nconst color = \"red\";\nconst count = 3;\nconst message = `I have ${color ? `${count} ${color}` : count} apples`; // Noncompliant: nested template strings not easy to read\n```\n\nIn such situations, moving the nested template into a separate statement is preferable.\n\n```\nconst color = \"red\";\nconst count = 3;\nconst apples = color ? `${count} ${color}` : count;\nconst message = `I have ${apples} apples`;\n```\n\nThe rule makes an exception for nested template literals spanning multiple lines. It allows you to visually separate different sections and gives you more freedom in formatting your text, including line breaks, indentation, and other formatting elements, enhancing readability.\n\n```\nconst name = 'John';\nconst age = 42;\n\nconst message = `Hello ${name}!\nYou are ${age} years old.\n${`This is a nested template literal.`}\nIt can span multiple lines.`;\n```"},{"id":"typescript:S6606","title":"Nullish coalescing should be preferred","description":"#### How to fix it\n\nRewrite the logical expression `||` using `??` on the unchecked operands.\n\n##### Noncompliant code example\n\n```\nfunction either(x: number | undefined, y: number) {\n  return x || y;\n}\n```\n\n##### Compliant solution\n\n```\nfunction either(x: number | undefined, y: number) {\n  return x ?? y;\n}\n```\n\n##### Noncompliant code example\n\n```\nfunction either(x: number | undefined, y: number) {\n  return x !== undefined ? x : y;\n}\n```\n\n##### Compliant solution\n\n```\nfunction either(x: number | undefined, y: number) {\n  return x ?? y;\n}\n```\n\n#### Why is this an issue?\n\nThe nullish coalescing operator `??` allows providing a default value when dealing with `null` or `undefined`. It only coalesces when the original value is `null` or `undefined`. Therefore, it is safer and shorter than relying upon chaining logical `||` expressions or testing against `null` or `undefined` explicitly.\n\nThis rule reports when disjunctions (`||`) and conditionals (`?`) can be safely replaced with coalescing (`??`).\n\nThe TSConfig needs to set `strictNullChecks` to `true` for the rule to work properly.\n\n#### References\n\n##### Documentation\n\n*   [typescript-eslint](https://typescript-eslint.io/) - Rule [prefer-nullish-coalescing](https://github.com/typescript-eslint/typescript-eslint/blob/main/packages/eslint-plugin/docs/rules/prefer-nullish-coalescing.mdx)\n*   [MDN - Nullish coalescing](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Nullish_coalescing)"},{"id":"typescript:S6959","title":"\"Array.reduce()\" calls should include an initial value","description":"#### Why is this an issue?\n\nThe `Array.prototype.reduce()` method in JavaScript is used to apply a function against an accumulator and each element in the array (from left to right) to reduce it to a single output value. It is a convenient method that can simplify logic in your code.\n\nHowever, it’s important to always provide an initial value as the second argument to `reduce()`. The initial value is used as the first argument to the first call of the callback function. If no initial value is supplied, JavaScript will use the first element of the array as the initial accumulator value and start iterating at the second element.\n\nThis can lead to runtime errors if the array is empty, as `reduce()` will throw a TypeError.\n\n```\nfunction sum(xs) {\n  return xs.reduce((acc, current) => acc + current); // Noncompliant\n}\nconsole.log(sum([1, 2, 3, 4, 5])); // Prints 15\nconsole.log(sum([])); // TypeError: Reduce of empty array with no initial value\n```\n\nTo fix this, always provide an initial value as the second argument to `reduce()`.\n\n```\nfunction sum(xs) {\n  return xs.reduce((acc, current) => acc + current, 0);\n}\nconsole.log(sum([1, 2, 3, 4, 5])); // Prints 15\nconsole.log(sum([])); // Prints 0\n```\n\n#### References\n\n##### Documentation\n\n*   MDN web docs - [Array.prototype.reduce()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce)\n*   MDN web docs - [TypeError: Reduce of empty array with no initial value](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Errors/Reduce_of_empty_array_with_no_initial_value)"}]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"default","branch":null,"snapshot":{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"src/todos/fossaApi.ts","version":1,"retrievedAt":"2026-12-15T00:24:16.807Z","analysisBranch":"main","analyzedAt":"2026-12-15T00:06:49.000Z","findings":[{"id":"0c56059b-6585-4a2d-9bc7-f513883a00eb","rule":"typescript:S6606","severity":"MINOR","message":"Prefer using nullish coalescing operator (`??=`) instead of an assignment expression, as it is simpler to read.","path":"src/todos/fossaApi.ts","resolved":true,"returned":true},{"id":"0ce145a9-dc46-4c4d-828a-a2f33f3fb9db","rule":"typescript:S3776","severity":"CRITICAL","message":"Refactor this function to reduce its Cognitive Complexity from 34 to the 15 allowed.","path":"src/todos/fossaApi.ts","resolved":true,"returned":true},{"id":"467a0f36-03b6-48d6-a012-5e712e8b13d3","rule":"typescript:S4624","severity":"MAJOR","message":"Refactor this code to not use nested template literals.","path":"src/todos/fossaApi.ts","resolved":true,"returned":true},{"id":"4c8e2e30-55c2-4eef-8c91-e4a145358618","rule":"typescript:S3358","severity":"MAJOR","message":"Extract this nested ternary operation into an independent statement.","path":"src/todos/fossaApi.ts","resolved":true,"returned":true},{"id":"95550948-6cfb-4291-996b-3191097de5ac","rule":"typescript:S3776","severity":"CRITICAL","message":"Refactor this function to reduce its Cognitive Complexity from 24 to the 15 allowed.","path":"src/todos/fossaApi.ts","resolved":true,"returned":true},{"id":"bca2f49d-3b56-493f-838b-a4574a7cc9ec","rule":"typescript:S6959","severity":"MAJOR","message":"Add an initial value to this \"reduce()\" call.","path":"src/todos/fossaApi.ts","resolved":true,"returned":true},{"id":"dba1f6bb-c4cf-440b-a4b4-13d636a6a9fb","rule":"typescript:S4624","severity":"MAJOR","message":"Refactor this code to not use nested template literals.","path":"src/todos/fossaApi.ts","resolved":true,"returned":true}],"rules":[{"id":"typescript:S3358","title":"Ternary operators should not be nested","description":"#### Why is this an issue?\n\nNested ternaries are hard to read and can make the order of operations complex to understand.\n\n```\nfunction getReadableStatus(job) {\n  return job.isRunning() ? \"Running\" : job.hasErrors() ? \"Failed\" : \"Succeeded \";  // Noncompliant\n}\n```\n\nInstead, use another line to express the nested operation in a separate statement.\n\n```\nfunction getReadableStatus(job) {\n  if (job.isRunning()) {\n    return \"Running\";\n  }\n  return job.hasErrors() ? \"Failed\" : \"Succeeded\";\n}\n```\n\n##### Exceptions\n\nThis rule does not apply in JSX expressions to support conditional rendering and conditional attributes as long as the nesting happens in separate JSX expression containers, i.e. JSX elements embedding JavaScript code, as shown below:\n\n```\nreturn (\n\u003c\u003e\n  {isLoading ? (\n    \u003cLoader active /\u003e\n  ) : (\n    \u003cPanel label={isEditing ? 'Open' : 'Not open'}\u003e\n      \u003ca\u003e{isEditing ? 'Close now' : 'Start now'}\u003c/a\u003e\n      \u003cCheckbox onClick={!saving ? setSaving(saving =\u003e !saving) : null} /\u003e\n    \u003c/Panel\u003e\n  )}\n\u003c/\u003e\n);\n```\n\nIf you have nested ternaries in the same JSX expression container, refactor your logic into a separate function like that:\n\n```\nfunction myComponent(condition) {\n  if (condition \u003c 0) {\n    return '\u003cDownSign\u003eit is negative\u003c/DownSign\u003e';\n  } else if (condition \u003e 0) {\n    return '\u003cUpSign\u003eit is positive\u003c/UpSign\u003e';\n  } else {\n    return '\u003cBarSign\u003eit is zero\u003c/BarSign\u003e';\n  }\n}\n\nreturn (\n  {myComponent(foo)}\n);\n```\n\n#### References\n\n##### Articles & blog posts\n\n*   Sonar - [Stop nesting ternaries in JavaScript](https://www.sonarsource.com/blog/stop-nesting-ternaries-javascript/)"},{"id":"typescript:S3776","title":"Cognitive Complexity of functions should not be too high","description":"#### References\n\n##### Documentation\n\n*   Sonar - [Cognitive Complexity](https://www.sonarsource.com/docs/CognitiveComplexity.pdf)\n\n##### Articles & blog posts\n\n*   Sonar Blog - [5 Clean Code Tips for Reducing Cognitive Complexity](https://www.sonarsource.com/blog/5-clean-code-tips-for-reducing-cognitive-complexity/)\n\n#### Overview\n\nThis rule raises an issue when the code cognitive complexity of a function is above a certain threshold.\n\n#### How to fix it\n\nReducing cognitive complexity can be challenging.  \nHere are a few suggestions:\n\n*   **Extract complex conditions in a new function.**  \n    Mixed operators in condition will increase complexity. Extracting the condition in a new function with an appropriate name will reduce cognitive load.\n*   **Break down large functions.**  \n    Large functions can be hard to understand and maintain. If a function is doing too many things, consider breaking it down into smaller, more manageable functions. Each function should have a single responsibility.\n*   **Avoid deep nesting by returning early.**  \n    To avoid the nesting of conditions, process exceptional cases first and return early.\n*   **Use null-safe operations (if available in the language).**  \n    When available the `.?` or `??` operator replaces multiple tests and simplifies the flow.\n\n**Extraction of a complex condition in a new function.**\n\n##### Noncompliant code example\n\nThe code is using a complex condition and has a cognitive cost of 3.\n\n```\nfunction calculateFinalPrice(user, cart) {\n  let total = calculateTotal(cart);\n  if (user.hasMembership                       // +1 (if)\n    && user.orders \u003e 10                        // +1 (more than one condition)\n    && user.accountActive\n    && !user.hasDiscount\n    || user.orders === 1) {                    // +1 (change of operator in condition)\n      total = applyDiscount(user, total);\n  }\n  return total;\n}\n```\n\n##### Compliant solution\n\nEven if the cognitive complexity of the whole program did not change, it is easier for a reader to understand the code of the `calculateFinalPrice` function, which now only has a cognitive cost of 1.\n\n```\nfunction calculateFinalPrice(user, cart) {\n  let total = calculateTotal(cart);\n  if (isEligibleForDiscount(user)) {       // +1 (if)\n    total = applyDiscount(user, total);\n  }\n  return total;\n}\n\nfunction isEligibleForDiscount(user) {\n  return user.hasMembership\n    && user.orders \u003e 10                     // +1 (more than one condition)\n    && user.accountActive\n    && !user.hasDiscount\n    || user.orders === 1                    // +1 (change of operator in condition)\n}\n```\n\n**Break down large functions.**\n\n##### Noncompliant code example\n\nFor example, consider a function that calculates the total price of a shopping cart, including sales tax and shipping.  \n_Note:_ The code is simplified here, to illustrate the purpose. Please imagine there is more happening in the `for` loops.\n\n```\nfunction calculateTotal(cart) {\n  let total = 0;\n  for (let i = 0; i \u003c cart.length; i++) {       // +1 (for)\n    total += cart[i].price;\n  }\n\n  // calculateSalesTax\n  for (let i = 0; i \u003c cart.length; i++) {       // +1 (for)\n    total += 0.2 * cart[i].price;\n  }\n\n  //calculateShipping\n  total += 5 * cart.length;\n\n  return total;\n}\n```\n\nThis function could be refactored into smaller functions: The complexity is spread over multiple functions and the complex `calculateTotal` has now a complexity score of zero.\n\n##### Compliant solution\n\n```\nfunction calculateTotal(cart) {\n  let total = calculateSubtotal(cart);\n  total += calculateSalesTax(cart);\n  total += calculateShipping(cart);\n  return total;\n}\n\nfunction calculateSubtotal(cart) {\n  let subTotal = 0;\n  for (const item of cart) {        // +1 (for)\n    subTotal += item.price;\n  }\n  return subTotal;\n}\n\nfunction calculateSalesTax(cart) {\n  let salesTax = 0;\n  for (const item of cart) {        // +1 (for)\n    salesTax += 0.2 * item.price;\n  }\n  return salesTax;\n}\n\nfunction calculateShipping(cart) {\n  return 5 * cart.length;\n}\n```\n\n**Avoid deep nesting by returning early.**\n\n##### Noncompliant code example\n\nThe below code has a cognitive complexity of 6.\n\n```\nfunction calculateDiscount(price, user) {\n  if (isEligibleForDiscount(user)) {  // +1 ( if )\n    if (user?.hasMembership) {        // +2 ( nested if )\n      return price * 0.9;\n  } else if (user?.orders === 1 ) {   // +1 ( else )\n          return price * 0.95;\n    } else {                          // +1 ( else )\n      return price;\n    }\n  } else {                            // +1 ( else )\n    return price;\n  }\n}\n```\n\n##### Compliant solution\n\nChecking for the edge case first flattens the `if` statements and reduces the cognitive complexity to 3.\n\n```\nfunction calculateDiscount(price, user) {\n    if (!isEligibleForDiscount(user)) {  // +1 ( if )\n      return price;\n    }\n    if (user?.hasMembership) {           // +1 ( if )\n      return price * 0.9;\n    }\n    if (user?.orders === 1) {            // +1 ( if )\n      return price * 0.95;\n    }\n    return price;\n}\n```\n\n**Use the optional chaining operator to access data.**\n\nIn the below code, the cognitive complexity is increased due to the multiple checks required to access the manufacturer’s name. This can be simplified using the optional chaining operator.\n\n##### Noncompliant code example\n\n```\nlet manufacturerName = null;\n\nif (product && product.details && product.details.manufacturer) { // +1 (if) +1 (multiple condition)\n    manufacturerName = product.details.manufacturer.name;\n}\nif (manufacturerName) { // +1 (if)\n  console.log(manufacturerName);\n} else {\n  console.log('Manufacturer name not found');\n}\n```\n\n##### Compliant solution\n\nThe optional chaining operator will return `undefined` if any reference in the chain is `undefined` or `null`, avoiding multiple checks:\n\n```\nlet manufacturerName = product?.details?.manufacturer?.name;\n\nif (manufacturerName) { // +1 (if)\n  console.log(manufacturerName);\n} else {\n  console.log('Manufacturer name not found');\n}\n```\n\n##### Pitfalls\n\nAs this code is complex, ensure that you have unit tests that cover the code before refactoring.\n\n#### Why is this an issue?\n\nCognitive Complexity is a measure of how hard it is to understand the control flow of a unit of code. Code with high cognitive complexity is hard to read, understand, test, and modify.\n\nAs a rule of thumb, high cognitive complexity is a sign that the code should be refactored into smaller, easier-to-manage pieces.\n\n##### Which syntax in code does impact cognitive complexity score?\n\nHere are the core concepts:\n\n*   **Cognitive complexity is incremented each time the code breaks the normal linear reading flow.**  \n    This concerns, for example, loop structures, conditionals, catches, switches, jumps to labels, and conditions mixing multiple operators.\n*   **Each nesting level increases complexity.**  \n    During code reading, the deeper you go through nested layers, the harder it becomes to keep the context in mind.\n*   **Method calls are free**  \n    A well-picked method name is a summary of multiple lines of code. A reader can first explore a high-level view of what the code is performing then go deeper and deeper by looking at called functions content.  \n    _Note:_ This does not apply to recursive calls, those will increment cognitive score.\n\nThe method of computation is fully detailed in the pdf linked in the resources.\n\nNote that the calculation of cognitive complexity at function level deviates from the documented process. Given the functional nature of JavaScript, nesting functions is a prevalent practice, especially within frameworks like React.js. Consequently, the cognitive complexity of functions remains independent from one another. This means that the complexity of a nesting function does not increase with the complexity of nested functions.\n\n##### What is the potential impact?\n\nDevelopers spend more time reading and understanding code than writing it. High cognitive complexity slows down changes and increases the cost of maintenance.\n\n##### Exceptions\n\nCognitive complexity calculations exclude logical expressions using the `||` and `??` operators.\n\n```\nfunction greet(name) {\n    name = name || 'Guest';\n    console.log('Hello, ' + name + '!');\n}\n```"},{"id":"typescript:S4624","title":"Template literals should not be nested","description":"#### References\n\n##### Documentation\n\n*   MDN web docs - [Template literals (Template strings)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Template_literals)\n\n#### Why is this an issue?\n\nTemplate literals, also known as template strings, allow for string interpolation and multiline strings in JavaScript. They provide a more convenient and flexible way to work with strings compared to traditional string concatenation or manipulation.\n\nTemplate literals are delimited with the backtick ``(`)`` character. They are a convenient way to include variables or expressions within a string using placeholders `` `${expression}` `` in the string and evaluate them dynamically.\n\nHowever, nesting template literals can make the code less readable. With each nested template literal, the code becomes more complex and harder to understand. It can be challenging to keep track of the opening and closing backticks and properly escape characters if needed.\n\n```\nconst color = \"red\";\nconst count = 3;\nconst message = `I have ${color ? `${count} ${color}` : count} apples`; // Noncompliant: nested template strings not easy to read\n```\n\nIn such situations, moving the nested template into a separate statement is preferable.\n\n```\nconst color = \"red\";\nconst count = 3;\nconst apples = color ? `${count} ${color}` : count;\nconst message = `I have ${apples} apples`;\n```\n\nThe rule makes an exception for nested template literals spanning multiple lines. It allows you to visually separate different sections and gives you more freedom in formatting your text, including line breaks, indentation, and other formatting elements, enhancing readability.\n\n```\nconst name = 'John';\nconst age = 42;\n\nconst message = `Hello ${name}!\nYou are ${age} years old.\n${`This is a nested template literal.`}\nIt can span multiple lines.`;\n```"},{"id":"typescript:S6606","title":"Nullish coalescing should be preferred","description":"#### How to fix it\n\nRewrite the logical expression `||` using `??` on the unchecked operands.\n\n##### Noncompliant code example\n\n```\nfunction either(x: number | undefined, y: number) {\n  return x || y;\n}\n```\n\n##### Compliant solution\n\n```\nfunction either(x: number | undefined, y: number) {\n  return x ?? y;\n}\n```\n\n##### Noncompliant code example\n\n```\nfunction either(x: number | undefined, y: number) {\n  return x !== undefined ? x : y;\n}\n```\n\n##### Compliant solution\n\n```\nfunction either(x: number | undefined, y: number) {\n  return x ?? y;\n}\n```\n\n#### Why is this an issue?\n\nThe nullish coalescing operator `??` allows providing a default value when dealing with `null` or `undefined`. It only coalesces when the original value is `null` or `undefined`. Therefore, it is safer and shorter than relying upon chaining logical `||` expressions or testing against `null` or `undefined` explicitly.\n\nThis rule reports when disjunctions (`||`) and conditionals (`?`) can be safely replaced with coalescing (`??`).\n\nThe TSConfig needs to set `strictNullChecks` to `true` for the rule to work properly.\n\n#### References\n\n##### Documentation\n\n*   [typescript-eslint](https://typescript-eslint.io/) - Rule [prefer-nullish-coalescing](https://github.com/typescript-eslint/typescript-eslint/blob/main/packages/eslint-plugin/docs/rules/prefer-nullish-coalescing.mdx)\n*   [MDN - Nullish coalescing](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Nullish_coalescing)"},{"id":"typescript:S6959","title":"\"Array.reduce()\" calls should include an initial value","description":"#### Why is this an issue?\n\nThe `Array.prototype.reduce()` method in JavaScript is used to apply a function against an accumulator and each element in the array (from left to right) to reduce it to a single output value. It is a convenient method that can simplify logic in your code.\n\nHowever, it’s important to always provide an initial value as the second argument to `reduce()`. The initial value is used as the first argument to the first call of the callback function. If no initial value is supplied, JavaScript will use the first element of the array as the initial accumulator value and start iterating at the second element.\n\nThis can lead to runtime errors if the array is empty, as `reduce()` will throw a TypeError.\n\n```\nfunction sum(xs) {\n  return xs.reduce((acc, current) =\u003e acc + current); // Noncompliant\n}\nconsole.log(sum([1, 2, 3, 4, 5])); // Prints 15\nconsole.log(sum([])); // TypeError: Reduce of empty array with no initial value\n```\n\nTo fix this, always provide an initial value as the second argument to `reduce()`.\n\n```\nfunction sum(xs) {\n  return xs.reduce((acc, current) =\u003e acc + current, 0);\n}\nconsole.log(sum([1, 2, 3, 4, 5])); // Prints 15\nconsole.log(sum([])); // Prints 0\n```\n\n#### References\n\n##### Documentation\n\n*   MDN web docs - [Array.prototype.reduce()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce)\n*   MDN web docs - [TypeError: Reduce of empty array with no initial value](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Errors/Reduce_of_empty_array_with_no_initial_value)"}]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [x] [0c56059b-6585-4a2d-9bc7-f513883a00eb] `typescript:S6606` — Prefer using nullish coalescing operator (\`??=\`) instead of an assignment expression, as it is simpler to read. (src/todos/fossaApi.ts)
- [x] [0ce145a9-dc46-4c4d-828a-a2f33f3fb9db] `typescript:S3776` — Refactor this function to reduce its Cognitive Complexity from 34 to the 15 allowed. (src/todos/fossaApi.ts)
- [x] [467a0f36-03b6-48d6-a012-5e712e8b13d3] `typescript:S4624` — Refactor this code to not use nested template literals. (src/todos/fossaApi.ts)
- [x] [4c8e2e30-55c2-4eef-8c91-e4a145358618] `typescript:S3358` — Extract this nested ternary operation into an independent statement. (src/todos/fossaApi.ts)
- [x] [95550948-6cfb-4291-996b-3191097de5ac] `typescript:S3776` — Refactor this function to reduce its Cognitive Complexity from 24 to the 15 allowed. (src/todos/fossaApi.ts)
- [x] [bca2f49d-3b56-493f-838b-a4574a7cc9ec] `typescript:S6959` — Add an initial value to this "reduce()" call. (src/todos/fossaApi.ts)
- [x] [dba1f6bb-c4cf-440b-a4b4-13d636a6a9fb] `typescript:S4624` — Refactor this code to not use nested template literals. (src/todos/fossaApi.ts)

### End Findings

- [x] Scan findings are resolved and cleared by the latest scanner results
- [x] Verify changes with local tests


## Work Log

### 2026-12-15T00:24:16.807Z - Scanner import

Scanner findings: 7 resolved, 0 open, 0 unknown. Status changed to completed.

### 2026-12-15 - Local SonarQube finding remediation

- Replaced the undefined-only message assignment with `??=` and seeded the scan-selection reduction from the first validated project scan; strict timestamp comparison preserves the first scan on ties.
- Added regression tests for first incomplete-category message selection and timestamp-tie selection.
- Validation: `npm run compile && npm test` passed (800 passing, 1 pending); scoped Biome lint passed; `git diff --check` passed for the changed source/test files.
- The imported SonarQube snapshot predates these edits. Finding checkboxes and scan-clearance criteria remain open pending a fresh full-project SonarQube analysis.

### 2026-12-14T23:54:53.176Z - Scanner import

Scanner findings: 5 resolved, 2 open, 0 unknown. Status changed to in-progress.

### 2026-12-14T04:30:37.408Z - Scanner import

Scanner findings: 5 resolved, 0 open, 0 unknown.

### 2026-12-14T03:30:20.180Z - Scanner import

Scanner findings: 5 resolved, 0 open, 0 unknown.

### 2026-12-14 - Decompose FOSSA project discovery

- Extracted `fetchDiscoveryPage()`, `addDiscoveredProjects()`, and `collectDiscoveredProjects()` from `discoverFossaProjects()` for single-page parsing, validation/deduplication, and bounded pagination.
- Preserved validation order, query parameters, pagination and limit behavior, first-page total handling/clamping, deduplication, and malformed-payload errors. Added regression coverage for a negative server-reported total.
- Worker validation: `npm run compile` passed; focused FOSSA tests passed (42); full `npm test` passed (727 passing, 1 pending); scoped Biome lint and `git diff --check` passed.
- All five imported findings have local changes or regression coverage; none is claimed scanner-cleared because no fresh full-project analysis is available.

### 2026-12-14 - Decompose FOSSA finding pagination

- Extracted `fetchIssuesPage()`, `mapIssuesToFindings()`, and `collectCategoryFindings()` from `fetchFossaFindings()` to isolate page parsing, status/deduplication, and bounded pagination.
- Preserved request parameters, validation order, pagination stop and maximum behavior, deduplication, ignored counts, and 202 no-results message behavior. Added coverage for the bounded page maximum.
- Lead added an explicit normalized-input prelude to preserve validation order and a regression assertion that invalid categories are reported before an invalid page count.
- Integrated `npm test` after that change passed: 726 passing, 1 pending, exit 0. Worker also reported compile, focused tests, Biome lint, and scoped diff check passing.
- No fresh full-project SonarQube scan was run; finding criteria remain open pending analysis.

### 2026-12-14 - Refactor FOSSA nested expressions

- Refactored the `requestJson` HTTP error message and `toFinding` package coordinate expressions in `src/todos/fossaApi.ts`, preserving message text and finding paths.
- Added two regression tests in `src/test/fossaApi.test.ts` for the missing-server-message case and package-coordinate fallback behavior.
- Triaged the unblocked P1 todo as actionable and moved it from pending to in-progress in response to the request to work through the SonarQube todos.
- Worker validation: `npx mocha --ui tdd out/test/fossaApi.test.js` passed (40 tests); `npx biome lint` and scoped `git diff --check` passed. Project `npx tsc -p ./ --noEmit` was blocked by a concurrent compile error in `src/todos/codeScanningService.ts:1338`; no integrated `npm test` was run during that transient failure.
- Reviewed all five findings. The two high-complexity functions remain for follow-up; the three addressed finding checkboxes remain open until a fresh SonarQube scan confirms clearance.
- No full-project scan was run; the imported 2026-12-14 snapshot predates these edits.

### 2026-12-14T02:15:57.324Z - Scanner import

Scanner findings: 0 resolved, 5 open, 0 unknown.

### 2026-12-14T02:12:35.699Z - Scanner import

Scanner findings: 0 resolved, 5 open, 0 unknown.



### 2026-12-14T04:47:20.017Z

Ran npm test: 733 passing, 1 pending; pretest compile and full lint passed. Local-test verification is now satisfied.

req:verify-tests-20261214-sq025


## Resume Context

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-15T00:24:16.807Z. Scanner findings: 7 resolved, 0 open, 0 unknown.
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->

