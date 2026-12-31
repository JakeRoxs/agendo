---
status: completed
priority: p1
issue_id: "sq-035"
tags: [code-scanning, sonarqube]
dependencies: []
scan_identity: 1e47ff1dff281317c046352fe922e3fada94ef99df3d200169ec087c402d56df
scan_source: sonarqube
scan_scope: "sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351"
scan_grouping: file
scan_target: "resources/canvas/agendo-work-session/settings.mjs"
scan_refreshed_at: "2026-12-31T00:30:12.147Z"
scan_analysis_branch: "main"
scan_analyzed_at: "2026-12-31T00:19:56.000Z"
scan_review_required: false
---

# resources/canvas/agendo-work-session/settings.mjs

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-31T00:30:12.147Z

**Branch:** main

**Latest analysis reported by SonarQube:** 2026-12-31T00:19:56.000Z

9 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### File: resources/canvas/agendo-work-session/settings.mjs | Line: not reported

**Rule:** javascript:S1788

**Problem:** Move this default parameter last, so callers can omit it instead of passing "undefined".

**Severity:** MAJOR

[View finding 01c553f9-7ac0-4407-b76a-c88a209431d0](sonarqube-issue://open?key=01c553f9-7ac0-4407-b76a-c88a209431d0&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: resources/canvas/agendo-work-session/settings.mjs | Line: not reported

**Rule:** javascript:S3776

**Problem:** Refactor this function to reduce its Cognitive Complexity from 18 to the 15 allowed.

**Severity:** CRITICAL

[View finding 06329ee1-2355-4e63-b689-6cddd8ca23c8](sonarqube-issue://open?key=06329ee1-2355-4e63-b689-6cddd8ca23c8&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: resources/canvas/agendo-work-session/settings.mjs | Line: not reported

**Rule:** javascript:S1788

**Problem:** Move this default parameter last, so callers can omit it instead of passing "undefined".

**Severity:** MAJOR

[View finding 4b98b79e-bcf7-4790-89b5-ac3d9e81c921](sonarqube-issue://open?key=4b98b79e-bcf7-4790-89b5-ac3d9e81c921&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: resources/canvas/agendo-work-session/settings.mjs | Line: not reported

**Rule:** javascript:S4624

**Problem:** Refactor this code to not use nested template literals.

**Severity:** MAJOR

[View finding 603beee1-1607-4ae2-a185-e3e3d853e7e4](sonarqube-issue://open?key=603beee1-1607-4ae2-a185-e3e3d853e7e4&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: resources/canvas/agendo-work-session/settings.mjs | Line: not reported

**Rule:** javascript:S7727

**Problem:** Do not pass function \`escapeHtml\` directly to \`.map(…)\`.

**Severity:** MAJOR

[View finding 7a5a4a59-394b-4734-8798-37a3fdbc17d9](sonarqube-issue://open?key=7a5a4a59-394b-4734-8798-37a3fdbc17d9&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: resources/canvas/agendo-work-session/settings.mjs | Line: not reported

**Rule:** javascript:S4624

**Problem:** Refactor this code to not use nested template literals.

**Severity:** MAJOR

[View finding b450b3a8-b329-470d-80cf-f3d9ded9c16a](sonarqube-issue://open?key=b450b3a8-b329-470d-80cf-f3d9ded9c16a&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: resources/canvas/agendo-work-session/settings.mjs | Line: not reported

**Rule:** javascript:S3358

**Problem:** Extract this nested ternary operation into an independent statement.

**Severity:** MAJOR

[View finding e7058341-c8d4-41fc-8743-bdb1214f67eb](sonarqube-issue://open?key=e7058341-c8d4-41fc-8743-bdb1214f67eb&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: resources/canvas/agendo-work-session/settings.mjs | Line: not reported

**Rule:** javascript:S4624

**Problem:** Refactor this code to not use nested template literals.

**Severity:** MAJOR

[View finding eb3cbd75-9aa3-4bae-ad2c-a5ac240e7049](sonarqube-issue://open?key=eb3cbd75-9aa3-4bae-ad2c-a5ac240e7049&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: resources/canvas/agendo-work-session/settings.mjs | Line: not reported

**Rule:** javascript:S1788

**Problem:** Move this default parameter last, so callers can omit it instead of passing "undefined".

**Severity:** MAJOR

[View finding ee9bdd65-97c4-4bae-9917-59ad2cf2c84a](sonarqube-issue://open?key=ee9bdd65-97c4-4bae-9917-59ad2cf2c84a&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

### Rule: Function parameters with default values should be last

**Rule ID:** javascript:S1788

#### References

##### Documentation

*   [typescript-eslint](https://typescript-eslint.io/) - Rule [default-param-last](https://github.com/typescript-eslint/typescript-eslint/blob/main/packages/eslint-plugin/docs/rules/default-param-last.mdx)
*   MDN web docs - [Default parameters](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/Default_parameters)
*   Redux Documentation - [Writing Reducers](https://redux.js.org/tutorials/fundamentals/part-3-state-actions-reducers#writing-reducers)

#### Why is this an issue?

Default parameter values allow callers to specify as many or as few arguments as they want while getting the same functionality and minimizing boilerplate, wrapper code, making a function easier to use.

All function parameters with default values should be declared after the function parameters without default values. Otherwise, it makes it impossible for callers to take advantage of defaults; they must re-specify the defaulted values or pass `undefined` to be able to specify the non-default parameters.

```
function multiply(a = 1, b) { // Noncompliant: parameter with default value should be last
  return a*b;
}

let x = multiply(1, 42); // Cannot benefit from default value
```

Reorder the function parameters so that the ones with default values come after the ones without default values.

```
function multiply(b, a = 1) {
  return a*b;
}

let x = multiply(42);
```

##### Exceptions

When writing Redux reducers, there is a convention to use default argument syntax to provide initial state (first argument), while action (second argument) is mandatory. A reducer may be called with `undefined` as the state value when the application is being initialized. The action parameter may be named `action` or destructured inline as long as `type` is one of the destructured properties.

```
// Named action parameter
export default function appReducer(state = initialState, action) {
  switch (action.type) {
    default:
      return state;
  }
}

// Destructured action parameter
export const isLoading = (state = true, { type }) => {
  switch (type) {
    default:
      return state;
  }
};
```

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

### Rule: Template literals should not be nested

**Rule ID:** javascript:S4624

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

### Rule: Function references should not be passed directly to iterator methods

**Rule ID:** javascript:S7727

#### Overview

This is an issue when passing a function reference directly to array iterator methods like `map`, `forEach`, `filter`, `find`, `some`, `every`, `reduce`, `reduceRight`, or `flatMap`.

#### Why is this an issue?

Array iterator methods in JavaScript pass multiple arguments to their callback functions: the current element, the index, and the entire array. When you pass a function reference directly to these methods, the function receives all these arguments, not just the element.

This can cause unexpected behavior in two scenarios:

1.  **Function signature changes**: If the referenced function is later modified to accept additional parameters, it may start using the index or array arguments unintentionally, leading to different behavior.
2.  **Unintended parameter usage**: The function might already accept multiple parameters for other purposes, causing it to misinterpret the index or array as meaningful input.

For example, if you have `[1, 2, 3].map(parseInt)`, the `parseInt` function receives both the element and the index. Since `parseInt(string, radix)` uses the second parameter as the radix, this produces unexpected results: `[1, NaN, NaN]` instead of `[1, 2, 3]`.

This issue is particularly problematic when working with external libraries or modules that might change their function signatures in future versions, potentially breaking your code without any obvious indication.

##### What is the potential impact?

This can lead to subtle bugs that are difficult to debug, especially when:

*   External dependencies update their function signatures
*   Functions are refactored to accept additional parameters
*   The unexpected behavior only manifests with certain data patterns

These bugs can cause incorrect data processing, application crashes, or security vulnerabilities if the unexpected parameters affect business logic or data validation.

##### How to fix?

Wrap the function reference in an arrow function or anonymous function to explicitly control which parameters are passed. This ensures only the intended arguments reach your function.

##### Non-compliant code example

```
const numbers = [1, 2, 3];
const result = numbers.map(parseInt); // Noncompliant
```

##### Compliant code example

```
const numbers = [1, 2, 3];
const result = numbers.map(element => parseInt(element));
```

##### Documentation

*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [no-array-callback-reference](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/no-array-callback-reference.md)
*   MDN - Array.prototype.map() - [Documentation for the map method and its callback parameters](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/map)
*   MDN - Array iteration methods - [Overview of all array iteration methods and their callback signatures](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array#iteration_methods)

<!-- agendo:scan-snapshot
{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"resources/canvas/agendo-work-session/settings.mjs","version":1,"retrievedAt":"2026-12-31T00:30:12.147Z","analysisBranch":"main","analyzedAt":"2026-12-31T00:19:56.000Z","findings":[{"id":"01c553f9-7ac0-4407-b76a-c88a209431d0","rule":"javascript:S1788","severity":"MAJOR","message":"Move this default parameter last, so callers can omit it instead of passing \"undefined\".","path":"resources/canvas/agendo-work-session/settings.mjs","resolved":true,"returned":true},{"id":"06329ee1-2355-4e63-b689-6cddd8ca23c8","rule":"javascript:S3776","severity":"CRITICAL","message":"Refactor this function to reduce its Cognitive Complexity from 18 to the 15 allowed.","path":"resources/canvas/agendo-work-session/settings.mjs","resolved":true,"returned":true},{"id":"4b98b79e-bcf7-4790-89b5-ac3d9e81c921","rule":"javascript:S1788","severity":"MAJOR","message":"Move this default parameter last, so callers can omit it instead of passing \"undefined\".","path":"resources/canvas/agendo-work-session/settings.mjs","resolved":true,"returned":true},{"id":"603beee1-1607-4ae2-a185-e3e3d853e7e4","rule":"javascript:S4624","severity":"MAJOR","message":"Refactor this code to not use nested template literals.","path":"resources/canvas/agendo-work-session/settings.mjs","resolved":true,"returned":true},{"id":"7a5a4a59-394b-4734-8798-37a3fdbc17d9","rule":"javascript:S7727","severity":"MAJOR","message":"Do not pass function `escapeHtml` directly to `.map(…)`.","path":"resources/canvas/agendo-work-session/settings.mjs","resolved":true,"returned":true},{"id":"b450b3a8-b329-470d-80cf-f3d9ded9c16a","rule":"javascript:S4624","severity":"MAJOR","message":"Refactor this code to not use nested template literals.","path":"resources/canvas/agendo-work-session/settings.mjs","resolved":true,"returned":true},{"id":"e7058341-c8d4-41fc-8743-bdb1214f67eb","rule":"javascript:S3358","severity":"MAJOR","message":"Extract this nested ternary operation into an independent statement.","path":"resources/canvas/agendo-work-session/settings.mjs","resolved":true,"returned":true},{"id":"eb3cbd75-9aa3-4bae-ad2c-a5ac240e7049","rule":"javascript:S4624","severity":"MAJOR","message":"Refactor this code to not use nested template literals.","path":"resources/canvas/agendo-work-session/settings.mjs","resolved":true,"returned":true},{"id":"ee9bdd65-97c4-4bae-9917-59ad2cf2c84a","rule":"javascript:S1788","severity":"MAJOR","message":"Move this default parameter last, so callers can omit it instead of passing \"undefined\".","path":"resources/canvas/agendo-work-session/settings.mjs","resolved":true,"returned":true}],"rules":[{"id":"javascript:S1788","title":"Function parameters with default values should be last","description":"#### References\n\n##### Documentation\n\n*   [typescript-eslint](https://typescript-eslint.io/) - Rule [default-param-last](https://github.com/typescript-eslint/typescript-eslint/blob/main/packages/eslint-plugin/docs/rules/default-param-last.mdx)\n*   MDN web docs - [Default parameters](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/Default_parameters)\n*   Redux Documentation - [Writing Reducers](https://redux.js.org/tutorials/fundamentals/part-3-state-actions-reducers#writing-reducers)\n\n#### Why is this an issue?\n\nDefault parameter values allow callers to specify as many or as few arguments as they want while getting the same functionality and minimizing boilerplate, wrapper code, making a function easier to use.\n\nAll function parameters with default values should be declared after the function parameters without default values. Otherwise, it makes it impossible for callers to take advantage of defaults; they must re-specify the defaulted values or pass `undefined` to be able to specify the non-default parameters.\n\n```\nfunction multiply(a = 1, b) { // Noncompliant: parameter with default value should be last\n  return a*b;\n}\n\nlet x = multiply(1, 42); // Cannot benefit from default value\n```\n\nReorder the function parameters so that the ones with default values come after the ones without default values.\n\n```\nfunction multiply(b, a = 1) {\n  return a*b;\n}\n\nlet x = multiply(42);\n```\n\n##### Exceptions\n\nWhen writing Redux reducers, there is a convention to use default argument syntax to provide initial state (first argument), while action (second argument) is mandatory. A reducer may be called with `undefined` as the state value when the application is being initialized. The action parameter may be named `action` or destructured inline as long as `type` is one of the destructured properties.\n\n```\n// Named action parameter\nexport default function appReducer(state = initialState, action) {\n  switch (action.type) {\n    default:\n      return state;\n  }\n}\n\n// Destructured action parameter\nexport const isLoading = (state = true, { type }) => {\n  switch (type) {\n    default:\n      return state;\n  }\n};\n```"},{"id":"javascript:S3358","title":"Ternary operators should not be nested","description":"#### Why is this an issue?\n\nNested ternaries are hard to read and can make the order of operations complex to understand.\n\n```\nfunction getReadableStatus(job) {\n  return job.isRunning() ? \"Running\" : job.hasErrors() ? \"Failed\" : \"Succeeded \";  // Noncompliant\n}\n```\n\nInstead, use another line to express the nested operation in a separate statement.\n\n```\nfunction getReadableStatus(job) {\n  if (job.isRunning()) {\n    return \"Running\";\n  }\n  return job.hasErrors() ? \"Failed\" : \"Succeeded\";\n}\n```\n\n##### Exceptions\n\nThis rule does not apply in JSX expressions to support conditional rendering and conditional attributes as long as the nesting happens in separate JSX expression containers, i.e. JSX elements embedding JavaScript code, as shown below:\n\n```\nreturn (\n\u003c>\n  {isLoading ? (\n    \u003cLoader active />\n  ) : (\n    \u003cPanel label={isEditing ? 'Open' : 'Not open'}>\n      \u003ca>{isEditing ? 'Close now' : 'Start now'}\u003c/a>\n      \u003cCheckbox onClick={!saving ? setSaving(saving => !saving) : null} />\n    \u003c/Panel>\n  )}\n\u003c/>\n);\n```\n\nIf you have nested ternaries in the same JSX expression container, refactor your logic into a separate function like that:\n\n```\nfunction myComponent(condition) {\n  if (condition \u003c 0) {\n    return '\u003cDownSign>it is negative\u003c/DownSign>';\n  } else if (condition > 0) {\n    return '\u003cUpSign>it is positive\u003c/UpSign>';\n  } else {\n    return '\u003cBarSign>it is zero\u003c/BarSign>';\n  }\n}\n\nreturn (\n  {myComponent(foo)}\n);\n```\n\n#### References\n\n##### Articles & blog posts\n\n*   Sonar - [Stop nesting ternaries in JavaScript](https://www.sonarsource.com/blog/stop-nesting-ternaries-javascript/)"},{"id":"javascript:S3776","title":"Cognitive Complexity of functions should not be too high","description":"#### References\n\n##### Documentation\n\n*   Sonar - [Cognitive Complexity](https://www.sonarsource.com/docs/CognitiveComplexity.pdf)\n\n##### Articles & blog posts\n\n*   Sonar Blog - [5 Clean Code Tips for Reducing Cognitive Complexity](https://www.sonarsource.com/blog/5-clean-code-tips-for-reducing-cognitive-complexity/)\n\n#### Overview\n\nThis rule raises an issue when the code cognitive complexity of a function is above a certain threshold.\n\n#### How to fix it\n\nReducing cognitive complexity can be challenging.  \nHere are a few suggestions:\n\n*   **Extract complex conditions in a new function.**  \n    Mixed operators in condition will increase complexity. Extracting the condition in a new function with an appropriate name will reduce cognitive load.\n*   **Break down large functions.**  \n    Large functions can be hard to understand and maintain. If a function is doing too many things, consider breaking it down into smaller, more manageable functions. Each function should have a single responsibility.\n*   **Avoid deep nesting by returning early.**  \n    To avoid the nesting of conditions, process exceptional cases first and return early.\n*   **Use null-safe operations (if available in the language).**  \n    When available the `.?` or `??` operator replaces multiple tests and simplifies the flow.\n\n**Extraction of a complex condition in a new function.**\n\n##### Noncompliant code example\n\nThe code is using a complex condition and has a cognitive cost of 3.\n\n```\nfunction calculateFinalPrice(user, cart) {\n  let total = calculateTotal(cart);\n  if (user.hasMembership                       // +1 (if)\n    && user.orders > 10                        // +1 (more than one condition)\n    && user.accountActive\n    && !user.hasDiscount\n    || user.orders === 1) {                    // +1 (change of operator in condition)\n      total = applyDiscount(user, total);\n  }\n  return total;\n}\n```\n\n##### Compliant solution\n\nEven if the cognitive complexity of the whole program did not change, it is easier for a reader to understand the code of the `calculateFinalPrice` function, which now only has a cognitive cost of 1.\n\n```\nfunction calculateFinalPrice(user, cart) {\n  let total = calculateTotal(cart);\n  if (isEligibleForDiscount(user)) {       // +1 (if)\n    total = applyDiscount(user, total);\n  }\n  return total;\n}\n\nfunction isEligibleForDiscount(user) {\n  return user.hasMembership\n    && user.orders > 10                     // +1 (more than one condition)\n    && user.accountActive\n    && !user.hasDiscount\n    || user.orders === 1                    // +1 (change of operator in condition)\n}\n```\n\n**Break down large functions.**\n\n##### Noncompliant code example\n\nFor example, consider a function that calculates the total price of a shopping cart, including sales tax and shipping.  \n_Note:_ The code is simplified here, to illustrate the purpose. Please imagine there is more happening in the `for` loops.\n\n```\nfunction calculateTotal(cart) {\n  let total = 0;\n  for (let i = 0; i \u003c cart.length; i++) {       // +1 (for)\n    total += cart[i].price;\n  }\n\n  // calculateSalesTax\n  for (let i = 0; i \u003c cart.length; i++) {       // +1 (for)\n    total += 0.2 * cart[i].price;\n  }\n\n  //calculateShipping\n  total += 5 * cart.length;\n\n  return total;\n}\n```\n\nThis function could be refactored into smaller functions: The complexity is spread over multiple functions and the complex `calculateTotal` has now a complexity score of zero.\n\n##### Compliant solution\n\n```\nfunction calculateTotal(cart) {\n  let total = calculateSubtotal(cart);\n  total += calculateSalesTax(cart);\n  total += calculateShipping(cart);\n  return total;\n}\n\nfunction calculateSubtotal(cart) {\n  let subTotal = 0;\n  for (const item of cart) {        // +1 (for)\n    subTotal += item.price;\n  }\n  return subTotal;\n}\n\nfunction calculateSalesTax(cart) {\n  let salesTax = 0;\n  for (const item of cart) {        // +1 (for)\n    salesTax += 0.2 * item.price;\n  }\n  return salesTax;\n}\n\nfunction calculateShipping(cart) {\n  return 5 * cart.length;\n}\n```\n\n**Avoid deep nesting by returning early.**\n\n##### Noncompliant code example\n\nThe below code has a cognitive complexity of 6.\n\n```\nfunction calculateDiscount(price, user) {\n  if (isEligibleForDiscount(user)) {  // +1 ( if )\n    if (user?.hasMembership) {        // +2 ( nested if )\n      return price * 0.9;\n  } else if (user?.orders === 1 ) {   // +1 ( else )\n          return price * 0.95;\n    } else {                          // +1 ( else )\n      return price;\n    }\n  } else {                            // +1 ( else )\n    return price;\n  }\n}\n```\n\n##### Compliant solution\n\nChecking for the edge case first flattens the `if` statements and reduces the cognitive complexity to 3.\n\n```\nfunction calculateDiscount(price, user) {\n    if (!isEligibleForDiscount(user)) {  // +1 ( if )\n      return price;\n    }\n    if (user?.hasMembership) {           // +1 ( if )\n      return price * 0.9;\n    }\n    if (user?.orders === 1) {            // +1 ( if )\n      return price * 0.95;\n    }\n    return price;\n}\n```\n\n**Use the optional chaining operator to access data.**\n\nIn the below code, the cognitive complexity is increased due to the multiple checks required to access the manufacturer’s name. This can be simplified using the optional chaining operator.\n\n##### Noncompliant code example\n\n```\nlet manufacturerName = null;\n\nif (product && product.details && product.details.manufacturer) { // +1 (if) +1 (multiple condition)\n    manufacturerName = product.details.manufacturer.name;\n}\nif (manufacturerName) { // +1 (if)\n  console.log(manufacturerName);\n} else {\n  console.log('Manufacturer name not found');\n}\n```\n\n##### Compliant solution\n\nThe optional chaining operator will return `undefined` if any reference in the chain is `undefined` or `null`, avoiding multiple checks:\n\n```\nlet manufacturerName = product?.details?.manufacturer?.name;\n\nif (manufacturerName) { // +1 (if)\n  console.log(manufacturerName);\n} else {\n  console.log('Manufacturer name not found');\n}\n```\n\n##### Pitfalls\n\nAs this code is complex, ensure that you have unit tests that cover the code before refactoring.\n\n#### Why is this an issue?\n\nCognitive Complexity is a measure of how hard it is to understand the control flow of a unit of code. Code with high cognitive complexity is hard to read, understand, test, and modify.\n\nAs a rule of thumb, high cognitive complexity is a sign that the code should be refactored into smaller, easier-to-manage pieces.\n\n##### Which syntax in code does impact cognitive complexity score?\n\nHere are the core concepts:\n\n*   **Cognitive complexity is incremented each time the code breaks the normal linear reading flow.**  \n    This concerns, for example, loop structures, conditionals, catches, switches, jumps to labels, and conditions mixing multiple operators.\n*   **Each nesting level increases complexity.**  \n    During code reading, the deeper you go through nested layers, the harder it becomes to keep the context in mind.\n*   **Method calls are free**  \n    A well-picked method name is a summary of multiple lines of code. A reader can first explore a high-level view of what the code is performing then go deeper and deeper by looking at called functions content.  \n    _Note:_ This does not apply to recursive calls, those will increment cognitive score.\n\nThe method of computation is fully detailed in the pdf linked in the resources.\n\nNote that the calculation of cognitive complexity at function level deviates from the documented process. Given the functional nature of JavaScript, nesting functions is a prevalent practice, especially within frameworks like React.js. Consequently, the cognitive complexity of functions remains independent from one another. This means that the complexity of a nesting function does not increase with the complexity of nested functions.\n\n##### What is the potential impact?\n\nDevelopers spend more time reading and understanding code than writing it. High cognitive complexity slows down changes and increases the cost of maintenance.\n\n##### Exceptions\n\nCognitive complexity calculations exclude logical expressions using the `||` and `??` operators.\n\n```\nfunction greet(name) {\n    name = name || 'Guest';\n    console.log('Hello, ' + name + '!');\n}\n```"},{"id":"javascript:S4624","title":"Template literals should not be nested","description":"#### References\n\n##### Documentation\n\n*   MDN web docs - [Template literals (Template strings)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Template_literals)\n\n#### Why is this an issue?\n\nTemplate literals, also known as template strings, allow for string interpolation and multiline strings in JavaScript. They provide a more convenient and flexible way to work with strings compared to traditional string concatenation or manipulation.\n\nTemplate literals are delimited with the backtick ``(`)`` character. They are a convenient way to include variables or expressions within a string using placeholders `` `${expression}` `` in the string and evaluate them dynamically.\n\nHowever, nesting template literals can make the code less readable. With each nested template literal, the code becomes more complex and harder to understand. It can be challenging to keep track of the opening and closing backticks and properly escape characters if needed.\n\n```\nconst color = \"red\";\nconst count = 3;\nconst message = `I have ${color ? `${count} ${color}` : count} apples`; // Noncompliant: nested template strings not easy to read\n```\n\nIn such situations, moving the nested template into a separate statement is preferable.\n\n```\nconst color = \"red\";\nconst count = 3;\nconst apples = color ? `${count} ${color}` : count;\nconst message = `I have ${apples} apples`;\n```\n\nThe rule makes an exception for nested template literals spanning multiple lines. It allows you to visually separate different sections and gives you more freedom in formatting your text, including line breaks, indentation, and other formatting elements, enhancing readability.\n\n```\nconst name = 'John';\nconst age = 42;\n\nconst message = `Hello ${name}!\nYou are ${age} years old.\n${`This is a nested template literal.`}\nIt can span multiple lines.`;\n```"},{"id":"javascript:S7727","title":"Function references should not be passed directly to iterator methods","description":"#### Overview\n\nThis is an issue when passing a function reference directly to array iterator methods like `map`, `forEach`, `filter`, `find`, `some`, `every`, `reduce`, `reduceRight`, or `flatMap`.\n\n#### Why is this an issue?\n\nArray iterator methods in JavaScript pass multiple arguments to their callback functions: the current element, the index, and the entire array. When you pass a function reference directly to these methods, the function receives all these arguments, not just the element.\n\nThis can cause unexpected behavior in two scenarios:\n\n1.  **Function signature changes**: If the referenced function is later modified to accept additional parameters, it may start using the index or array arguments unintentionally, leading to different behavior.\n2.  **Unintended parameter usage**: The function might already accept multiple parameters for other purposes, causing it to misinterpret the index or array as meaningful input.\n\nFor example, if you have `[1, 2, 3].map(parseInt)`, the `parseInt` function receives both the element and the index. Since `parseInt(string, radix)` uses the second parameter as the radix, this produces unexpected results: `[1, NaN, NaN]` instead of `[1, 2, 3]`.\n\nThis issue is particularly problematic when working with external libraries or modules that might change their function signatures in future versions, potentially breaking your code without any obvious indication.\n\n##### What is the potential impact?\n\nThis can lead to subtle bugs that are difficult to debug, especially when:\n\n*   External dependencies update their function signatures\n*   Functions are refactored to accept additional parameters\n*   The unexpected behavior only manifests with certain data patterns\n\nThese bugs can cause incorrect data processing, application crashes, or security vulnerabilities if the unexpected parameters affect business logic or data validation.\n\n##### How to fix?\n\nWrap the function reference in an arrow function or anonymous function to explicitly control which parameters are passed. This ensures only the intended arguments reach your function.\n\n##### Non-compliant code example\n\n```\nconst numbers = [1, 2, 3];\nconst result = numbers.map(parseInt); // Noncompliant\n```\n\n##### Compliant code example\n\n```\nconst numbers = [1, 2, 3];\nconst result = numbers.map(element => parseInt(element));\n```\n\n##### Documentation\n\n*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [no-array-callback-reference](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/no-array-callback-reference.md)\n*   MDN - Array.prototype.map() - [Documentation for the map method and its callback parameters](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/map)\n*   MDN - Array iteration methods - [Overview of all array iteration methods and their callback signatures](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array#iteration_methods)"}]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"default","branch":null,"snapshot":{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"resources/canvas/agendo-work-session/settings.mjs","version":1,"retrievedAt":"2026-12-31T00:30:12.147Z","analysisBranch":"main","analyzedAt":"2026-12-31T00:19:56.000Z","findings":[{"id":"01c553f9-7ac0-4407-b76a-c88a209431d0","rule":"javascript:S1788","severity":"MAJOR","message":"Move this default parameter last, so callers can omit it instead of passing \"undefined\".","path":"resources/canvas/agendo-work-session/settings.mjs","resolved":true,"returned":true},{"id":"06329ee1-2355-4e63-b689-6cddd8ca23c8","rule":"javascript:S3776","severity":"CRITICAL","message":"Refactor this function to reduce its Cognitive Complexity from 18 to the 15 allowed.","path":"resources/canvas/agendo-work-session/settings.mjs","resolved":true,"returned":true},{"id":"4b98b79e-bcf7-4790-89b5-ac3d9e81c921","rule":"javascript:S1788","severity":"MAJOR","message":"Move this default parameter last, so callers can omit it instead of passing \"undefined\".","path":"resources/canvas/agendo-work-session/settings.mjs","resolved":true,"returned":true},{"id":"603beee1-1607-4ae2-a185-e3e3d853e7e4","rule":"javascript:S4624","severity":"MAJOR","message":"Refactor this code to not use nested template literals.","path":"resources/canvas/agendo-work-session/settings.mjs","resolved":true,"returned":true},{"id":"7a5a4a59-394b-4734-8798-37a3fdbc17d9","rule":"javascript:S7727","severity":"MAJOR","message":"Do not pass function `escapeHtml` directly to `.map(…)`.","path":"resources/canvas/agendo-work-session/settings.mjs","resolved":true,"returned":true},{"id":"b450b3a8-b329-470d-80cf-f3d9ded9c16a","rule":"javascript:S4624","severity":"MAJOR","message":"Refactor this code to not use nested template literals.","path":"resources/canvas/agendo-work-session/settings.mjs","resolved":true,"returned":true},{"id":"e7058341-c8d4-41fc-8743-bdb1214f67eb","rule":"javascript:S3358","severity":"MAJOR","message":"Extract this nested ternary operation into an independent statement.","path":"resources/canvas/agendo-work-session/settings.mjs","resolved":true,"returned":true},{"id":"eb3cbd75-9aa3-4bae-ad2c-a5ac240e7049","rule":"javascript:S4624","severity":"MAJOR","message":"Refactor this code to not use nested template literals.","path":"resources/canvas/agendo-work-session/settings.mjs","resolved":true,"returned":true},{"id":"ee9bdd65-97c4-4bae-9917-59ad2cf2c84a","rule":"javascript:S1788","severity":"MAJOR","message":"Move this default parameter last, so callers can omit it instead of passing \"undefined\".","path":"resources/canvas/agendo-work-session/settings.mjs","resolved":true,"returned":true}],"rules":[{"id":"javascript:S1788","title":"Function parameters with default values should be last","description":"#### References\n\n##### Documentation\n\n*   [typescript-eslint](https://typescript-eslint.io/) - Rule [default-param-last](https://github.com/typescript-eslint/typescript-eslint/blob/main/packages/eslint-plugin/docs/rules/default-param-last.mdx)\n*   MDN web docs - [Default parameters](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/Default_parameters)\n*   Redux Documentation - [Writing Reducers](https://redux.js.org/tutorials/fundamentals/part-3-state-actions-reducers#writing-reducers)\n\n#### Why is this an issue?\n\nDefault parameter values allow callers to specify as many or as few arguments as they want while getting the same functionality and minimizing boilerplate, wrapper code, making a function easier to use.\n\nAll function parameters with default values should be declared after the function parameters without default values. Otherwise, it makes it impossible for callers to take advantage of defaults; they must re-specify the defaulted values or pass `undefined` to be able to specify the non-default parameters.\n\n```\nfunction multiply(a = 1, b) { // Noncompliant: parameter with default value should be last\n  return a*b;\n}\n\nlet x = multiply(1, 42); // Cannot benefit from default value\n```\n\nReorder the function parameters so that the ones with default values come after the ones without default values.\n\n```\nfunction multiply(b, a = 1) {\n  return a*b;\n}\n\nlet x = multiply(42);\n```\n\n##### Exceptions\n\nWhen writing Redux reducers, there is a convention to use default argument syntax to provide initial state (first argument), while action (second argument) is mandatory. A reducer may be called with `undefined` as the state value when the application is being initialized. The action parameter may be named `action` or destructured inline as long as `type` is one of the destructured properties.\n\n```\n// Named action parameter\nexport default function appReducer(state = initialState, action) {\n  switch (action.type) {\n    default:\n      return state;\n  }\n}\n\n// Destructured action parameter\nexport const isLoading = (state = true, { type }) =\u003e {\n  switch (type) {\n    default:\n      return state;\n  }\n};\n```"},{"id":"javascript:S3358","title":"Ternary operators should not be nested","description":"#### Why is this an issue?\n\nNested ternaries are hard to read and can make the order of operations complex to understand.\n\n```\nfunction getReadableStatus(job) {\n  return job.isRunning() ? \"Running\" : job.hasErrors() ? \"Failed\" : \"Succeeded \";  // Noncompliant\n}\n```\n\nInstead, use another line to express the nested operation in a separate statement.\n\n```\nfunction getReadableStatus(job) {\n  if (job.isRunning()) {\n    return \"Running\";\n  }\n  return job.hasErrors() ? \"Failed\" : \"Succeeded\";\n}\n```\n\n##### Exceptions\n\nThis rule does not apply in JSX expressions to support conditional rendering and conditional attributes as long as the nesting happens in separate JSX expression containers, i.e. JSX elements embedding JavaScript code, as shown below:\n\n```\nreturn (\n\u003c\u003e\n  {isLoading ? (\n    \u003cLoader active /\u003e\n  ) : (\n    \u003cPanel label={isEditing ? 'Open' : 'Not open'}\u003e\n      \u003ca\u003e{isEditing ? 'Close now' : 'Start now'}\u003c/a\u003e\n      \u003cCheckbox onClick={!saving ? setSaving(saving =\u003e !saving) : null} /\u003e\n    \u003c/Panel\u003e\n  )}\n\u003c/\u003e\n);\n```\n\nIf you have nested ternaries in the same JSX expression container, refactor your logic into a separate function like that:\n\n```\nfunction myComponent(condition) {\n  if (condition \u003c 0) {\n    return '\u003cDownSign\u003eit is negative\u003c/DownSign\u003e';\n  } else if (condition \u003e 0) {\n    return '\u003cUpSign\u003eit is positive\u003c/UpSign\u003e';\n  } else {\n    return '\u003cBarSign\u003eit is zero\u003c/BarSign\u003e';\n  }\n}\n\nreturn (\n  {myComponent(foo)}\n);\n```\n\n#### References\n\n##### Articles & blog posts\n\n*   Sonar - [Stop nesting ternaries in JavaScript](https://www.sonarsource.com/blog/stop-nesting-ternaries-javascript/)"},{"id":"javascript:S3776","title":"Cognitive Complexity of functions should not be too high","description":"#### References\n\n##### Documentation\n\n*   Sonar - [Cognitive Complexity](https://www.sonarsource.com/docs/CognitiveComplexity.pdf)\n\n##### Articles & blog posts\n\n*   Sonar Blog - [5 Clean Code Tips for Reducing Cognitive Complexity](https://www.sonarsource.com/blog/5-clean-code-tips-for-reducing-cognitive-complexity/)\n\n#### Overview\n\nThis rule raises an issue when the code cognitive complexity of a function is above a certain threshold.\n\n#### How to fix it\n\nReducing cognitive complexity can be challenging.  \nHere are a few suggestions:\n\n*   **Extract complex conditions in a new function.**  \n    Mixed operators in condition will increase complexity. Extracting the condition in a new function with an appropriate name will reduce cognitive load.\n*   **Break down large functions.**  \n    Large functions can be hard to understand and maintain. If a function is doing too many things, consider breaking it down into smaller, more manageable functions. Each function should have a single responsibility.\n*   **Avoid deep nesting by returning early.**  \n    To avoid the nesting of conditions, process exceptional cases first and return early.\n*   **Use null-safe operations (if available in the language).**  \n    When available the `.?` or `??` operator replaces multiple tests and simplifies the flow.\n\n**Extraction of a complex condition in a new function.**\n\n##### Noncompliant code example\n\nThe code is using a complex condition and has a cognitive cost of 3.\n\n```\nfunction calculateFinalPrice(user, cart) {\n  let total = calculateTotal(cart);\n  if (user.hasMembership                       // +1 (if)\n    && user.orders \u003e 10                        // +1 (more than one condition)\n    && user.accountActive\n    && !user.hasDiscount\n    || user.orders === 1) {                    // +1 (change of operator in condition)\n      total = applyDiscount(user, total);\n  }\n  return total;\n}\n```\n\n##### Compliant solution\n\nEven if the cognitive complexity of the whole program did not change, it is easier for a reader to understand the code of the `calculateFinalPrice` function, which now only has a cognitive cost of 1.\n\n```\nfunction calculateFinalPrice(user, cart) {\n  let total = calculateTotal(cart);\n  if (isEligibleForDiscount(user)) {       // +1 (if)\n    total = applyDiscount(user, total);\n  }\n  return total;\n}\n\nfunction isEligibleForDiscount(user) {\n  return user.hasMembership\n    && user.orders \u003e 10                     // +1 (more than one condition)\n    && user.accountActive\n    && !user.hasDiscount\n    || user.orders === 1                    // +1 (change of operator in condition)\n}\n```\n\n**Break down large functions.**\n\n##### Noncompliant code example\n\nFor example, consider a function that calculates the total price of a shopping cart, including sales tax and shipping.  \n_Note:_ The code is simplified here, to illustrate the purpose. Please imagine there is more happening in the `for` loops.\n\n```\nfunction calculateTotal(cart) {\n  let total = 0;\n  for (let i = 0; i \u003c cart.length; i++) {       // +1 (for)\n    total += cart[i].price;\n  }\n\n  // calculateSalesTax\n  for (let i = 0; i \u003c cart.length; i++) {       // +1 (for)\n    total += 0.2 * cart[i].price;\n  }\n\n  //calculateShipping\n  total += 5 * cart.length;\n\n  return total;\n}\n```\n\nThis function could be refactored into smaller functions: The complexity is spread over multiple functions and the complex `calculateTotal` has now a complexity score of zero.\n\n##### Compliant solution\n\n```\nfunction calculateTotal(cart) {\n  let total = calculateSubtotal(cart);\n  total += calculateSalesTax(cart);\n  total += calculateShipping(cart);\n  return total;\n}\n\nfunction calculateSubtotal(cart) {\n  let subTotal = 0;\n  for (const item of cart) {        // +1 (for)\n    subTotal += item.price;\n  }\n  return subTotal;\n}\n\nfunction calculateSalesTax(cart) {\n  let salesTax = 0;\n  for (const item of cart) {        // +1 (for)\n    salesTax += 0.2 * item.price;\n  }\n  return salesTax;\n}\n\nfunction calculateShipping(cart) {\n  return 5 * cart.length;\n}\n```\n\n**Avoid deep nesting by returning early.**\n\n##### Noncompliant code example\n\nThe below code has a cognitive complexity of 6.\n\n```\nfunction calculateDiscount(price, user) {\n  if (isEligibleForDiscount(user)) {  // +1 ( if )\n    if (user?.hasMembership) {        // +2 ( nested if )\n      return price * 0.9;\n  } else if (user?.orders === 1 ) {   // +1 ( else )\n          return price * 0.95;\n    } else {                          // +1 ( else )\n      return price;\n    }\n  } else {                            // +1 ( else )\n    return price;\n  }\n}\n```\n\n##### Compliant solution\n\nChecking for the edge case first flattens the `if` statements and reduces the cognitive complexity to 3.\n\n```\nfunction calculateDiscount(price, user) {\n    if (!isEligibleForDiscount(user)) {  // +1 ( if )\n      return price;\n    }\n    if (user?.hasMembership) {           // +1 ( if )\n      return price * 0.9;\n    }\n    if (user?.orders === 1) {            // +1 ( if )\n      return price * 0.95;\n    }\n    return price;\n}\n```\n\n**Use the optional chaining operator to access data.**\n\nIn the below code, the cognitive complexity is increased due to the multiple checks required to access the manufacturer’s name. This can be simplified using the optional chaining operator.\n\n##### Noncompliant code example\n\n```\nlet manufacturerName = null;\n\nif (product && product.details && product.details.manufacturer) { // +1 (if) +1 (multiple condition)\n    manufacturerName = product.details.manufacturer.name;\n}\nif (manufacturerName) { // +1 (if)\n  console.log(manufacturerName);\n} else {\n  console.log('Manufacturer name not found');\n}\n```\n\n##### Compliant solution\n\nThe optional chaining operator will return `undefined` if any reference in the chain is `undefined` or `null`, avoiding multiple checks:\n\n```\nlet manufacturerName = product?.details?.manufacturer?.name;\n\nif (manufacturerName) { // +1 (if)\n  console.log(manufacturerName);\n} else {\n  console.log('Manufacturer name not found');\n}\n```\n\n##### Pitfalls\n\nAs this code is complex, ensure that you have unit tests that cover the code before refactoring.\n\n#### Why is this an issue?\n\nCognitive Complexity is a measure of how hard it is to understand the control flow of a unit of code. Code with high cognitive complexity is hard to read, understand, test, and modify.\n\nAs a rule of thumb, high cognitive complexity is a sign that the code should be refactored into smaller, easier-to-manage pieces.\n\n##### Which syntax in code does impact cognitive complexity score?\n\nHere are the core concepts:\n\n*   **Cognitive complexity is incremented each time the code breaks the normal linear reading flow.**  \n    This concerns, for example, loop structures, conditionals, catches, switches, jumps to labels, and conditions mixing multiple operators.\n*   **Each nesting level increases complexity.**  \n    During code reading, the deeper you go through nested layers, the harder it becomes to keep the context in mind.\n*   **Method calls are free**  \n    A well-picked method name is a summary of multiple lines of code. A reader can first explore a high-level view of what the code is performing then go deeper and deeper by looking at called functions content.  \n    _Note:_ This does not apply to recursive calls, those will increment cognitive score.\n\nThe method of computation is fully detailed in the pdf linked in the resources.\n\nNote that the calculation of cognitive complexity at function level deviates from the documented process. Given the functional nature of JavaScript, nesting functions is a prevalent practice, especially within frameworks like React.js. Consequently, the cognitive complexity of functions remains independent from one another. This means that the complexity of a nesting function does not increase with the complexity of nested functions.\n\n##### What is the potential impact?\n\nDevelopers spend more time reading and understanding code than writing it. High cognitive complexity slows down changes and increases the cost of maintenance.\n\n##### Exceptions\n\nCognitive complexity calculations exclude logical expressions using the `||` and `??` operators.\n\n```\nfunction greet(name) {\n    name = name || 'Guest';\n    console.log('Hello, ' + name + '!');\n}\n```"},{"id":"javascript:S4624","title":"Template literals should not be nested","description":"#### References\n\n##### Documentation\n\n*   MDN web docs - [Template literals (Template strings)](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Template_literals)\n\n#### Why is this an issue?\n\nTemplate literals, also known as template strings, allow for string interpolation and multiline strings in JavaScript. They provide a more convenient and flexible way to work with strings compared to traditional string concatenation or manipulation.\n\nTemplate literals are delimited with the backtick ``(`)`` character. They are a convenient way to include variables or expressions within a string using placeholders `` `${expression}` `` in the string and evaluate them dynamically.\n\nHowever, nesting template literals can make the code less readable. With each nested template literal, the code becomes more complex and harder to understand. It can be challenging to keep track of the opening and closing backticks and properly escape characters if needed.\n\n```\nconst color = \"red\";\nconst count = 3;\nconst message = `I have ${color ? `${count} ${color}` : count} apples`; // Noncompliant: nested template strings not easy to read\n```\n\nIn such situations, moving the nested template into a separate statement is preferable.\n\n```\nconst color = \"red\";\nconst count = 3;\nconst apples = color ? `${count} ${color}` : count;\nconst message = `I have ${apples} apples`;\n```\n\nThe rule makes an exception for nested template literals spanning multiple lines. It allows you to visually separate different sections and gives you more freedom in formatting your text, including line breaks, indentation, and other formatting elements, enhancing readability.\n\n```\nconst name = 'John';\nconst age = 42;\n\nconst message = `Hello ${name}!\nYou are ${age} years old.\n${`This is a nested template literal.`}\nIt can span multiple lines.`;\n```"},{"id":"javascript:S7727","title":"Function references should not be passed directly to iterator methods","description":"#### Overview\n\nThis is an issue when passing a function reference directly to array iterator methods like `map`, `forEach`, `filter`, `find`, `some`, `every`, `reduce`, `reduceRight`, or `flatMap`.\n\n#### Why is this an issue?\n\nArray iterator methods in JavaScript pass multiple arguments to their callback functions: the current element, the index, and the entire array. When you pass a function reference directly to these methods, the function receives all these arguments, not just the element.\n\nThis can cause unexpected behavior in two scenarios:\n\n1.  **Function signature changes**: If the referenced function is later modified to accept additional parameters, it may start using the index or array arguments unintentionally, leading to different behavior.\n2.  **Unintended parameter usage**: The function might already accept multiple parameters for other purposes, causing it to misinterpret the index or array as meaningful input.\n\nFor example, if you have `[1, 2, 3].map(parseInt)`, the `parseInt` function receives both the element and the index. Since `parseInt(string, radix)` uses the second parameter as the radix, this produces unexpected results: `[1, NaN, NaN]` instead of `[1, 2, 3]`.\n\nThis issue is particularly problematic when working with external libraries or modules that might change their function signatures in future versions, potentially breaking your code without any obvious indication.\n\n##### What is the potential impact?\n\nThis can lead to subtle bugs that are difficult to debug, especially when:\n\n*   External dependencies update their function signatures\n*   Functions are refactored to accept additional parameters\n*   The unexpected behavior only manifests with certain data patterns\n\nThese bugs can cause incorrect data processing, application crashes, or security vulnerabilities if the unexpected parameters affect business logic or data validation.\n\n##### How to fix?\n\nWrap the function reference in an arrow function or anonymous function to explicitly control which parameters are passed. This ensures only the intended arguments reach your function.\n\n##### Non-compliant code example\n\n```\nconst numbers = [1, 2, 3];\nconst result = numbers.map(parseInt); // Noncompliant\n```\n\n##### Compliant code example\n\n```\nconst numbers = [1, 2, 3];\nconst result = numbers.map(element =\u003e parseInt(element));\n```\n\n##### Documentation\n\n*   [eslint-plugin-unicorn](https://github.com/sindresorhus/eslint-plugin-unicorn#readme) - Rule [no-array-callback-reference](https://github.com/sindresorhus/eslint-plugin-unicorn/blob/HEAD/docs/rules/no-array-callback-reference.md)\n*   MDN - Array.prototype.map() - [Documentation for the map method and its callback parameters](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/map)\n*   MDN - Array iteration methods - [Overview of all array iteration methods and their callback signatures](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array#iteration_methods)"}]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [x] [01c553f9-7ac0-4407-b76a-c88a209431d0] `javascript:S1788` — Move this default parameter last, so callers can omit it instead of passing "undefined". (resources/canvas/agendo-work-session/settings.mjs)
- [x] [06329ee1-2355-4e63-b689-6cddd8ca23c8] `javascript:S3776` — Refactor this function to reduce its Cognitive Complexity from 18 to the 15 allowed. (resources/canvas/agendo-work-session/settings.mjs)
- [x] [4b98b79e-bcf7-4790-89b5-ac3d9e81c921] `javascript:S1788` — Move this default parameter last, so callers can omit it instead of passing "undefined". (resources/canvas/agendo-work-session/settings.mjs)
- [x] [603beee1-1607-4ae2-a185-e3e3d853e7e4] `javascript:S4624` — Refactor this code to not use nested template literals. (resources/canvas/agendo-work-session/settings.mjs)
- [x] [7a5a4a59-394b-4734-8798-37a3fdbc17d9] `javascript:S7727` — Do not pass function \`escapeHtml\` directly to \`.map(…)\`. (resources/canvas/agendo-work-session/settings.mjs)
- [x] [b450b3a8-b329-470d-80cf-f3d9ded9c16a] `javascript:S4624` — Refactor this code to not use nested template literals. (resources/canvas/agendo-work-session/settings.mjs)
- [x] [e7058341-c8d4-41fc-8743-bdb1214f67eb] `javascript:S3358` — Extract this nested ternary operation into an independent statement. (resources/canvas/agendo-work-session/settings.mjs)
- [x] [eb3cbd75-9aa3-4bae-ad2c-a5ac240e7049] `javascript:S4624` — Refactor this code to not use nested template literals. (resources/canvas/agendo-work-session/settings.mjs)
- [x] [ee9bdd65-97c4-4bae-9917-59ad2cf2c84a] `javascript:S1788` — Move this default parameter last, so callers can omit it instead of passing "undefined". (resources/canvas/agendo-work-session/settings.mjs)

### End Findings

- [x] Scan findings are resolved and cleared by the latest scanner results
- [x] Verify changes with local tests


## Work Log

### 2026-12-31T00:30:12.147Z - Scanner import

Scanner findings: 9 resolved, 0 open, 0 unknown.

### 2026-12-16T06:07:37.459Z - Scanner import

Scanner findings: 5 resolved, 0 open, 0 unknown. Status changed to completed.

### 2026-12-16T05:06:05.688Z - Scanner import

Scanner findings: 0 resolved, 5 open, 0 unknown.



### 2026-12-16T05:30:48.930Z

Refactored settings.mjs: extracted select option markup, removed nested version ternaries/template literals, split component note/action generation, and wrapped escapeHtml in a map callback. Validation: 39 settings tests passed; node --check passed; direct Biome lint and git diff --check passed. Scanner clearance remains unverified pending a fresh full-project scan.

req:sq035-settings-refactor-20261216


## Resume Context

**Current state:** settings.mjs findings have been addressed and verified by 39 passing settings tests, syntax check, direct lint, and whitespace check. The scanner status is unchanged and remains unverified.

**Next step:** Continue the p1 queue with sq-036 (statusLifecycle.js); preserve the fresh full-project scan as the clearance gate.

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-31T00:30:12.147Z. Scanner findings: 9 resolved, 0 open, 0 unknown.
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->

