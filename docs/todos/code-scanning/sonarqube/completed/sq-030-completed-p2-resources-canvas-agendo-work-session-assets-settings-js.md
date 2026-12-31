---
status: completed
priority: p2
issue_id: "sq-030"
tags: [code-scanning, sonarqube]
dependencies: []
scan_identity: 6ddb6c1a980e264e1328bf943073e991acbeeb8ec1eb7f11b7533cd701266b91
scan_source: sonarqube
scan_scope: "sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351"
scan_grouping: file
scan_target: "resources/canvas/agendo-work-session/assets/settings.js"
scan_refreshed_at: "2026-12-31T00:30:12.143Z"
scan_analysis_branch: "main"
scan_analyzed_at: "2026-12-31T00:19:56.000Z"
scan_review_required: false
---

# resources/canvas/agendo-work-session/assets/settings.js

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-31T00:30:12.143Z

**Branch:** main

**Latest analysis reported by SonarQube:** 2026-12-31T00:19:56.000Z

2 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### File: resources/canvas/agendo-work-session/assets/settings.js | Line: not reported

**Rule:** javascript:S9383

**Problem:** Promises must be awaited, end with a call to .catch, end with a call to .then with a rejection handler or be explicitly marked as ignored with the \`void\` operator.

**Severity:** MAJOR

[View finding 2f3925af-24b1-455e-8f6a-b4893616b690](sonarqube-issue://open?key=2f3925af-24b1-455e-8f6a-b4893616b690&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: resources/canvas/agendo-work-session/assets/settings.js | Line: not reported

**Rule:** javascript:S9383

**Problem:** Promises must be awaited, end with a call to .catch, end with a call to .then with a rejection handler or be explicitly marked as ignored with the \`void\` operator.

**Severity:** MAJOR

[View finding e5d61c7e-a128-432b-85b2-d2f422eceb49](sonarqube-issue://open?key=e5d61c7e-a128-432b-85b2-d2f422eceb49&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

### Rule: Promises should not be left unhandled

**Rule ID:** javascript:S9383

#### How to fix it

Make sure every Promise-returning statement is handled in one of the following ways:

*   `await` it.
*   `return` it, so that the caller becomes responsible for handling it.
*   Attach a rejection handler with `.catch()`, or pass a rejection handler as the second argument to `.then()`.
*   If you are dealing with several Promises at once, combine them with `Promise.all()`, `Promise.allSettled()`, `Promise.race()`, or `Promise.any()` before handling the result, instead of leaving an array of Promises unhandled.

If a Promise’s outcome genuinely does not matter and you want to make that explicit, use the `void` operator on the expression. This documents that the Promise is intentionally left unobserved. Note that this does not make rejections disappear: it only silences this rule, so it should be reserved for Promises that you know cannot practically reject, or that are otherwise covered by a global unhandled-rejection handler.

##### Noncompliant code example

```
function sendMetrics(payload) {
  fetch('/metrics', { method: 'POST', body: payload }); // Noncompliant: nothing handles a failed request
}
```

##### Compliant solution

```
async function sendMetrics(payload) {
  await fetch('/metrics', { method: 'POST', body: payload });
}
```

##### Noncompliant code example

```
function logAndForget() {
  fetchLogs().then(logs => storeLogs(logs)); // Noncompliant: no rejection handler
}
```

##### Compliant solution

```
function logAndForget() {
  fetchLogs()
    .then(logs => storeLogs(logs))
    .catch(error => reportError(error));
}
```

##### Noncompliant code example

```
function notifyAll(subscribers) {
  subscribers.map(subscriber => subscriber.notify()); // Noncompliant: an array of unhandled Promises
}
```

##### Compliant solution

```
async function notifyAll(subscribers) {
  await Promise.all(subscribers.map(subscriber => subscriber.notify()));
}
```

##### Noncompliant code example

```
function onClick() {
  trackEvent('button_clicked'); // Noncompliant: the Promise is left unhandled and is not marked as intentionally ignored
}
```

##### Compliant solution

```
function onClick() {
  // The analytics call is not expected to fail in a way that matters here.
  void trackEvent('button_clicked');
}
```

#### References

##### Documentation

*   [typescript-eslint](https://typescript-eslint.io/) - Rule [no-floating-promises](https://typescript-eslint.io/rules/no-floating-promises/)
*   [eslint-plugin-promise](https://github.com/eslint-community/eslint-plugin-promise) - Rule [catch-or-return](https://github.com/eslint-community/eslint-plugin-promise/blob/main/docs/rules/catch-or-return.md)
*   MDN web docs - [Promise](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise)
*   MDN web docs - [Using promises](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Using_promises)
*   MDN web docs - [`void` operator](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/void)
*   Node.js Documentation - [Event: 'unhandledRejection'](https://nodejs.org/api/process.html#event-unhandledrejection)

##### Related rules

*   [S6544](/coding_rules#rule_key=javascript%3AS6544) - Promises should not be misused

#### Why is this an issue?

A Promise represents the eventual result of an asynchronous operation. When a Promise is created but neither awaited, returned, nor given a rejection handler, it is said to be "floating": nothing in the code observes whether it eventually resolves or rejects.

This is a frequent source of bugs:

*   If the Promise rejects, nothing in the code reacts to the failure. The rejection escapes to the runtime’s global handler instead of the error handling around the call site, so recovery, retries, and user-facing messages never run.
*   Operations that were meant to happen in a specific order may instead run concurrently or out of order, because the code moved on before the asynchronous operation completed. Code that depends on the result may then execute too early, using stale or default data.
*   An array of Promises, such as the result of a `map()` call, is just as easy to leave unhandled as a single Promise, and is a common way to accidentally launch several operations without ever finding out if any of them failed.

This rule applies to Promise-valued statements. Promises used where another type is expected, such as in a conditional or a spread, are covered by [S6544](/coding_rules#rule_key=javascript%3AS6544).

##### What is the potential impact?

An unhandled rejection is not contained to the operation that failed. Since Node.js 15, the [default `--unhandled-rejections` mode](https://nodejs.org/api/cli.html#--unhandled-rejectionsmode) is `throw`, which raises the rejection as an uncaught exception and terminates the process unless an `unhandledRejection` hook is registered. A single unobserved background task can therefore take down a server that was otherwise healthy.

<!-- agendo:scan-snapshot
{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"resources/canvas/agendo-work-session/assets/settings.js","version":1,"retrievedAt":"2026-12-31T00:30:12.143Z","analysisBranch":"main","analyzedAt":"2026-12-31T00:19:56.000Z","findings":[{"id":"2f3925af-24b1-455e-8f6a-b4893616b690","rule":"javascript:S9383","severity":"MAJOR","message":"Promises must be awaited, end with a call to .catch, end with a call to .then with a rejection handler or be explicitly marked as ignored with the `void` operator.","path":"resources/canvas/agendo-work-session/assets/settings.js","resolved":true,"returned":true},{"id":"e5d61c7e-a128-432b-85b2-d2f422eceb49","rule":"javascript:S9383","severity":"MAJOR","message":"Promises must be awaited, end with a call to .catch, end with a call to .then with a rejection handler or be explicitly marked as ignored with the `void` operator.","path":"resources/canvas/agendo-work-session/assets/settings.js","resolved":true,"returned":true}],"rules":[{"id":"javascript:S9383","title":"Promises should not be left unhandled","description":"#### How to fix it\n\nMake sure every Promise-returning statement is handled in one of the following ways:\n\n*   `await` it.\n*   `return` it, so that the caller becomes responsible for handling it.\n*   Attach a rejection handler with `.catch()`, or pass a rejection handler as the second argument to `.then()`.\n*   If you are dealing with several Promises at once, combine them with `Promise.all()`, `Promise.allSettled()`, `Promise.race()`, or `Promise.any()` before handling the result, instead of leaving an array of Promises unhandled.\n\nIf a Promise’s outcome genuinely does not matter and you want to make that explicit, use the `void` operator on the expression. This documents that the Promise is intentionally left unobserved. Note that this does not make rejections disappear: it only silences this rule, so it should be reserved for Promises that you know cannot practically reject, or that are otherwise covered by a global unhandled-rejection handler.\n\n##### Noncompliant code example\n\n```\nfunction sendMetrics(payload) {\n  fetch('/metrics', { method: 'POST', body: payload }); // Noncompliant: nothing handles a failed request\n}\n```\n\n##### Compliant solution\n\n```\nasync function sendMetrics(payload) {\n  await fetch('/metrics', { method: 'POST', body: payload });\n}\n```\n\n##### Noncompliant code example\n\n```\nfunction logAndForget() {\n  fetchLogs().then(logs => storeLogs(logs)); // Noncompliant: no rejection handler\n}\n```\n\n##### Compliant solution\n\n```\nfunction logAndForget() {\n  fetchLogs()\n    .then(logs => storeLogs(logs))\n    .catch(error => reportError(error));\n}\n```\n\n##### Noncompliant code example\n\n```\nfunction notifyAll(subscribers) {\n  subscribers.map(subscriber => subscriber.notify()); // Noncompliant: an array of unhandled Promises\n}\n```\n\n##### Compliant solution\n\n```\nasync function notifyAll(subscribers) {\n  await Promise.all(subscribers.map(subscriber => subscriber.notify()));\n}\n```\n\n##### Noncompliant code example\n\n```\nfunction onClick() {\n  trackEvent('button_clicked'); // Noncompliant: the Promise is left unhandled and is not marked as intentionally ignored\n}\n```\n\n##### Compliant solution\n\n```\nfunction onClick() {\n  // The analytics call is not expected to fail in a way that matters here.\n  void trackEvent('button_clicked');\n}\n```\n\n#### References\n\n##### Documentation\n\n*   [typescript-eslint](https://typescript-eslint.io/) - Rule [no-floating-promises](https://typescript-eslint.io/rules/no-floating-promises/)\n*   [eslint-plugin-promise](https://github.com/eslint-community/eslint-plugin-promise) - Rule [catch-or-return](https://github.com/eslint-community/eslint-plugin-promise/blob/main/docs/rules/catch-or-return.md)\n*   MDN web docs - [Promise](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise)\n*   MDN web docs - [Using promises](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Using_promises)\n*   MDN web docs - [`void` operator](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/void)\n*   Node.js Documentation - [Event: 'unhandledRejection'](https://nodejs.org/api/process.html#event-unhandledrejection)\n\n##### Related rules\n\n*   [S6544](/coding_rules#rule_key=javascript%3AS6544) - Promises should not be misused\n\n#### Why is this an issue?\n\nA Promise represents the eventual result of an asynchronous operation. When a Promise is created but neither awaited, returned, nor given a rejection handler, it is said to be \"floating\": nothing in the code observes whether it eventually resolves or rejects.\n\nThis is a frequent source of bugs:\n\n*   If the Promise rejects, nothing in the code reacts to the failure. The rejection escapes to the runtime’s global handler instead of the error handling around the call site, so recovery, retries, and user-facing messages never run.\n*   Operations that were meant to happen in a specific order may instead run concurrently or out of order, because the code moved on before the asynchronous operation completed. Code that depends on the result may then execute too early, using stale or default data.\n*   An array of Promises, such as the result of a `map()` call, is just as easy to leave unhandled as a single Promise, and is a common way to accidentally launch several operations without ever finding out if any of them failed.\n\nThis rule applies to Promise-valued statements. Promises used where another type is expected, such as in a conditional or a spread, are covered by [S6544](/coding_rules#rule_key=javascript%3AS6544).\n\n##### What is the potential impact?\n\nAn unhandled rejection is not contained to the operation that failed. Since Node.js 15, the [default `--unhandled-rejections` mode](https://nodejs.org/api/cli.html#--unhandled-rejectionsmode) is `throw`, which raises the rejection as an uncaught exception and terminates the process unless an `unhandledRejection` hook is registered. A single unobserved background task can therefore take down a server that was otherwise healthy."}]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"default","branch":null,"snapshot":{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"resources/canvas/agendo-work-session/assets/settings.js","version":1,"retrievedAt":"2026-12-31T00:30:12.143Z","analysisBranch":"main","analyzedAt":"2026-12-31T00:19:56.000Z","findings":[{"id":"2f3925af-24b1-455e-8f6a-b4893616b690","rule":"javascript:S9383","severity":"MAJOR","message":"Promises must be awaited, end with a call to .catch, end with a call to .then with a rejection handler or be explicitly marked as ignored with the `void` operator.","path":"resources/canvas/agendo-work-session/assets/settings.js","resolved":true,"returned":true},{"id":"e5d61c7e-a128-432b-85b2-d2f422eceb49","rule":"javascript:S9383","severity":"MAJOR","message":"Promises must be awaited, end with a call to .catch, end with a call to .then with a rejection handler or be explicitly marked as ignored with the `void` operator.","path":"resources/canvas/agendo-work-session/assets/settings.js","resolved":true,"returned":true}],"rules":[{"id":"javascript:S9383","title":"Promises should not be left unhandled","description":"#### How to fix it\n\nMake sure every Promise-returning statement is handled in one of the following ways:\n\n*   `await` it.\n*   `return` it, so that the caller becomes responsible for handling it.\n*   Attach a rejection handler with `.catch()`, or pass a rejection handler as the second argument to `.then()`.\n*   If you are dealing with several Promises at once, combine them with `Promise.all()`, `Promise.allSettled()`, `Promise.race()`, or `Promise.any()` before handling the result, instead of leaving an array of Promises unhandled.\n\nIf a Promise’s outcome genuinely does not matter and you want to make that explicit, use the `void` operator on the expression. This documents that the Promise is intentionally left unobserved. Note that this does not make rejections disappear: it only silences this rule, so it should be reserved for Promises that you know cannot practically reject, or that are otherwise covered by a global unhandled-rejection handler.\n\n##### Noncompliant code example\n\n```\nfunction sendMetrics(payload) {\n  fetch('/metrics', { method: 'POST', body: payload }); // Noncompliant: nothing handles a failed request\n}\n```\n\n##### Compliant solution\n\n```\nasync function sendMetrics(payload) {\n  await fetch('/metrics', { method: 'POST', body: payload });\n}\n```\n\n##### Noncompliant code example\n\n```\nfunction logAndForget() {\n  fetchLogs().then(logs =\u003e storeLogs(logs)); // Noncompliant: no rejection handler\n}\n```\n\n##### Compliant solution\n\n```\nfunction logAndForget() {\n  fetchLogs()\n    .then(logs =\u003e storeLogs(logs))\n    .catch(error =\u003e reportError(error));\n}\n```\n\n##### Noncompliant code example\n\n```\nfunction notifyAll(subscribers) {\n  subscribers.map(subscriber =\u003e subscriber.notify()); // Noncompliant: an array of unhandled Promises\n}\n```\n\n##### Compliant solution\n\n```\nasync function notifyAll(subscribers) {\n  await Promise.all(subscribers.map(subscriber =\u003e subscriber.notify()));\n}\n```\n\n##### Noncompliant code example\n\n```\nfunction onClick() {\n  trackEvent('button_clicked'); // Noncompliant: the Promise is left unhandled and is not marked as intentionally ignored\n}\n```\n\n##### Compliant solution\n\n```\nfunction onClick() {\n  // The analytics call is not expected to fail in a way that matters here.\n  void trackEvent('button_clicked');\n}\n```\n\n#### References\n\n##### Documentation\n\n*   [typescript-eslint](https://typescript-eslint.io/) - Rule [no-floating-promises](https://typescript-eslint.io/rules/no-floating-promises/)\n*   [eslint-plugin-promise](https://github.com/eslint-community/eslint-plugin-promise) - Rule [catch-or-return](https://github.com/eslint-community/eslint-plugin-promise/blob/main/docs/rules/catch-or-return.md)\n*   MDN web docs - [Promise](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise)\n*   MDN web docs - [Using promises](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Using_promises)\n*   MDN web docs - [`void` operator](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/void)\n*   Node.js Documentation - [Event: 'unhandledRejection'](https://nodejs.org/api/process.html#event-unhandledrejection)\n\n##### Related rules\n\n*   [S6544](/coding_rules#rule_key=javascript%3AS6544) - Promises should not be misused\n\n#### Why is this an issue?\n\nA Promise represents the eventual result of an asynchronous operation. When a Promise is created but neither awaited, returned, nor given a rejection handler, it is said to be \"floating\": nothing in the code observes whether it eventually resolves or rejects.\n\nThis is a frequent source of bugs:\n\n*   If the Promise rejects, nothing in the code reacts to the failure. The rejection escapes to the runtime’s global handler instead of the error handling around the call site, so recovery, retries, and user-facing messages never run.\n*   Operations that were meant to happen in a specific order may instead run concurrently or out of order, because the code moved on before the asynchronous operation completed. Code that depends on the result may then execute too early, using stale or default data.\n*   An array of Promises, such as the result of a `map()` call, is just as easy to leave unhandled as a single Promise, and is a common way to accidentally launch several operations without ever finding out if any of them failed.\n\nThis rule applies to Promise-valued statements. Promises used where another type is expected, such as in a conditional or a spread, are covered by [S6544](/coding_rules#rule_key=javascript%3AS6544).\n\n##### What is the potential impact?\n\nAn unhandled rejection is not contained to the operation that failed. Since Node.js 15, the [default `--unhandled-rejections` mode](https://nodejs.org/api/cli.html#--unhandled-rejectionsmode) is `throw`, which raises the rejection as an uncaught exception and terminates the process unless an `unhandledRejection` hook is registered. A single unobserved background task can therefore take down a server that was otherwise healthy."}]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [x] [2f3925af-24b1-455e-8f6a-b4893616b690] `javascript:S9383` — Promises must be awaited, end with a call to .catch, end with a call to .then with a rejection handler or be explicitly marked as ignored with the \`void\` operator. (resources/canvas/agendo-work-session/assets/settings.js)
- [x] [e5d61c7e-a128-432b-85b2-d2f422eceb49] `javascript:S9383` — Promises must be awaited, end with a call to .catch, end with a call to .then with a rejection handler or be explicitly marked as ignored with the \`void\` operator. (resources/canvas/agendo-work-session/assets/settings.js)

### End Findings

- [x] Scan findings are resolved and cleared by the latest scanner results
- [x] Verify changes with local tests


## Work Log

### 2026-12-31T00:30:12.143Z - Scanner import

Scanner findings: 2 resolved, 0 open, 0 unknown.

### 2026-12-16T06:07:37.459Z - Scanner import

Scanner findings: 1 resolved, 0 open, 0 unknown. Status changed to completed.

### 2026-12-16T05:06:05.688Z - Scanner import

Scanner findings: 0 resolved, 1 open, 0 unknown.



### 2026-12-16T05:47:35.643Z

Returned the perform() promise from change and submit event listeners so each call is explicitly propagated rather than floating; perform already catches expected failures and updates the UI. Settings suite passes (39/39); node --check and git diff --check pass. The scanner finding and scan-clearance criterion remain unverified until a fresh SonarQube scan.

req:sq030-handle-settings-event-promises-20261216


## Resume Context

**Current state:** Settings event listeners now return perform() promises; the async action internally handles expected failures. Local settings tests pass (39/39), syntax and whitespace checks pass. Scanner finding is not marked cleared, and the scan criterion remains unmet pending fresh SonarQube analysis.

**Next step:** Continue active p2 todos, then lower-priority work. Reconcile all scanner findings only with fresh scan evidence.

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-31T00:30:12.143Z. Scanner findings: 2 resolved, 0 open, 0 unknown.
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->

