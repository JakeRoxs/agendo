---
status: completed
priority: p2
issue_id: "sq-039"
tags: [code-scanning, sonarqube]
dependencies: []
scan_identity: dfc2a4ce5216180df9d60f1ceca29be4922acd91a2a4021efc756aa3f1bf057a
scan_source: sonarqube
scan_scope: "sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351"
scan_grouping: file
scan_target: "src/todos/canvasViewer.ts"
scan_refreshed_at: "2026-12-23T00:04:57.332Z"
scan_analysis_branch: "main"
scan_analyzed_at: "2026-12-23T00:01:39.000Z"
scan_review_required: false
---

# src/todos/canvasViewer.ts

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-23T00:04:57.332Z

**Branch:** main

**Latest analysis reported by SonarQube:** 2026-12-23T00:01:39.000Z

2 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### File: src/todos/canvasViewer.ts | Line: not reported

**Rule:** typescript:S5869

**Problem:** Remove duplicates in this character class.

**Severity:** MAJOR

[View finding 6454b1c0-dc07-4c8f-8b24-14aa30df51ed](sonarqube-issue://open?key=6454b1c0-dc07-4c8f-8b24-14aa30df51ed&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: src/todos/canvasViewer.ts | Line: not reported

**Rule:** typescript:S5869

**Problem:** Remove duplicates in this character class.

**Severity:** MAJOR

[View finding 7b717f02-c126-44c7-8d23-c78329d6303d](sonarqube-issue://open?key=7b717f02-c126-44c7-8d23-c78329d6303d&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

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

<!-- agendo:scan-snapshot
{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"src/todos/canvasViewer.ts","version":1,"retrievedAt":"2026-12-23T00:04:57.332Z","analysisBranch":"main","analyzedAt":"2026-12-23T00:01:39.000Z","findings":[{"id":"6454b1c0-dc07-4c8f-8b24-14aa30df51ed","rule":"typescript:S5869","severity":"MAJOR","message":"Remove duplicates in this character class.","path":"src/todos/canvasViewer.ts","resolved":true,"returned":true},{"id":"7b717f02-c126-44c7-8d23-c78329d6303d","rule":"typescript:S5869","severity":"MAJOR","message":"Remove duplicates in this character class.","path":"src/todos/canvasViewer.ts","resolved":true,"returned":true}],"rules":[{"id":"typescript:S5869","title":"Character classes in regular expressions should not contain the same character twice","description":"#### References\n\n##### Documentation\n\n*   MDN web docs - [Character classes](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions/Character_classes)\n*   MDN web docs - [Character class escape](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Regular_expressions/Character_class_escape)\n\n#### How to fix it\n\nRemove the extra character, character range, or character class escape.\n\n##### Noncompliant code example\n\n```\n/[0-99]/ // Noncompliant, this won't actually match strings with two digits\n/[0-9.-_]/ // Noncompliant, .-_ is a range that already contains 0-9 (as well as various other characters such as capital letters)\n/[a-z0-9\\d]/ // Noncompliant, \\d matches a digit and is equivalent to [0-9]\n```\n\n##### Compliant solution\n\n```\n/[0-9]{1,2}/\n/[0-9.\\-_]/\n/[a-z\\d]/\n```\n\n#### Why is this an issue?\n\nCharacter classes in regular expressions are a convenient way to match one of several possible characters by listing the allowed characters or ranges of characters. If the same character is listed twice in the same character class or if the character class contains overlapping ranges, this has no effect.\n\nThus duplicate characters in a character class are either a simple oversight or a sign that a range in the character class matches more than is intended or that the author misunderstood how character classes work and wanted to match more than one character. A common example of the latter mistake is trying to use a range like `[0-99]` to match numbers of up to two digits, when in fact it is equivalent to `[0-9]`. Another common cause is forgetting to escape the `-` character, creating an unintended range that overlaps with other characters in the character class.\n\nCharacter ranges can also create duplicates when used with character class escapes. These are a type of escape sequence used in regular expressions to represent a specific set of characters. They are denoted by a backslash followed by a specific letter, such as `\\d` for digits, `\\w` for word characters, or `\\s` for whitespace characters. For example, the character class escape `\\d` is equivalent to the character range `[0-9]`, and the escape `\\w` is equivalent to `[a-zA-Z0-9_]`."}]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"default","branch":null,"snapshot":{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"src/todos/canvasViewer.ts","version":1,"retrievedAt":"2026-12-23T00:04:57.332Z","analysisBranch":"main","analyzedAt":"2026-12-23T00:01:39.000Z","findings":[{"id":"6454b1c0-dc07-4c8f-8b24-14aa30df51ed","rule":"typescript:S5869","severity":"MAJOR","message":"Remove duplicates in this character class.","path":"src/todos/canvasViewer.ts","resolved":true,"returned":true},{"id":"7b717f02-c126-44c7-8d23-c78329d6303d","rule":"typescript:S5869","severity":"MAJOR","message":"Remove duplicates in this character class.","path":"src/todos/canvasViewer.ts","resolved":true,"returned":true}],"rules":[{"id":"typescript:S5869","title":"Character classes in regular expressions should not contain the same character twice","description":"#### References\n\n##### Documentation\n\n*   MDN web docs - [Character classes](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_expressions/Character_classes)\n*   MDN web docs - [Character class escape](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Regular_expressions/Character_class_escape)\n\n#### How to fix it\n\nRemove the extra character, character range, or character class escape.\n\n##### Noncompliant code example\n\n```\n/[0-99]/ // Noncompliant, this won't actually match strings with two digits\n/[0-9.-_]/ // Noncompliant, .-_ is a range that already contains 0-9 (as well as various other characters such as capital letters)\n/[a-z0-9\\d]/ // Noncompliant, \\d matches a digit and is equivalent to [0-9]\n```\n\n##### Compliant solution\n\n```\n/[0-9]{1,2}/\n/[0-9.\\-_]/\n/[a-z\\d]/\n```\n\n#### Why is this an issue?\n\nCharacter classes in regular expressions are a convenient way to match one of several possible characters by listing the allowed characters or ranges of characters. If the same character is listed twice in the same character class or if the character class contains overlapping ranges, this has no effect.\n\nThus duplicate characters in a character class are either a simple oversight or a sign that a range in the character class matches more than is intended or that the author misunderstood how character classes work and wanted to match more than one character. A common example of the latter mistake is trying to use a range like `[0-99]` to match numbers of up to two digits, when in fact it is equivalent to `[0-9]`. Another common cause is forgetting to escape the `-` character, creating an unintended range that overlaps with other characters in the character class.\n\nCharacter ranges can also create duplicates when used with character class escapes. These are a type of escape sequence used in regular expressions to represent a specific set of characters. They are denoted by a backslash followed by a specific letter, such as `\\d` for digits, `\\w` for word characters, or `\\s` for whitespace characters. For example, the character class escape `\\d` is equivalent to the character range `[0-9]`, and the escape `\\w` is equivalent to `[a-zA-Z0-9_]`."}]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [x] [6454b1c0-dc07-4c8f-8b24-14aa30df51ed] `typescript:S5869` — Remove duplicates in this character class. (src/todos/canvasViewer.ts)
- [x] [7b717f02-c126-44c7-8d23-c78329d6303d] `typescript:S5869` — Remove duplicates in this character class. (src/todos/canvasViewer.ts)

### End Findings

- [x] Scan findings are resolved and cleared by the latest scanner results
- [x] Verify changes with local tests


## Work Log

### 2026-12-23T00:04:57.332Z - Scanner import

Scanner findings: 2 resolved, 0 open, 0 unknown. Status changed to completed.

### 2026-12-17T20:25:35.575Z - Scanner import

Scanner findings: 0 resolved, 2 open, 0 unknown.



### 2026-12-17T20:34:41.019Z

Simplified both issue-key and branch validation regexes from [\s\r\n\0] to [\s\0]; \s already includes CR/LF. Verified with npm test (862 passing, 1 pending, exit 0) and npx tsc -p ./ --noEmit. Fresh SonarQube analysis is still needed to confirm scan clearance.

req:sq039-sonar-leftover-fix-2026-12-17


## Resume Context

**Current state:** Both duplicated-character-class findings were simplified to [\s\0]. Full tests pass (862 passing, 1 pending) and TypeScript check is clean. The stored scanner snapshot predates this edit.
**Next step:** Run a fresh SonarQube analysis/import to confirm finding clearance before completing.

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-23T00:04:57.332Z. Scanner findings: 2 resolved, 0 open, 0 unknown.
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->

