---
status: completed
priority: p2
issue_id: "sq-032"
tags: [code-scanning, sonarqube]
dependencies: []
scan_identity: 4e75460abc4152a0bf88a2103099c3cdbc8c8b2d4f4a59d3cc0c3d94b654ee51
scan_source: sonarqube
scan_scope: "sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351"
scan_grouping: file
scan_target: "resources/canvas/agendo-work-session/markdown.mjs"
scan_refreshed_at: "2026-12-16T06:07:37.459Z"
scan_analysis_branch: "main"
scan_analyzed_at: "2026-12-16T06:04:37.000Z"
scan_review_required: false
---

# resources/canvas/agendo-work-session/markdown.mjs

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-16T06:07:37.459Z

**Branch:** main

**Latest analysis reported by SonarQube:** 2026-12-16T06:04:37.000Z

2 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### File: resources/canvas/agendo-work-session/markdown.mjs | Line: not reported

**Rule:** javascript:S3358

**Problem:** Extract this nested ternary operation into an independent statement.

**Severity:** MAJOR

[View finding d105a660-c97c-4e4f-8e7d-554d1d3a5722](sonarqube-issue://open?key=d105a660-c97c-4e4f-8e7d-554d1d3a5722&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

#### File: resources/canvas/agendo-work-session/markdown.mjs | Line: not reported

**Rule:** javascript:S6353

**Problem:** Use concise character class syntax '\\w' instead of '\[A-Za-z0-9\_\]'.

**Severity:** MINOR

[View finding f5b47174-fc3a-4c5d-8625-65cfdffc4db4](sonarqube-issue://open?key=f5b47174-fc3a-4c5d-8625-65cfdffc4db4&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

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

### Rule: Regular expression quantifiers and character classes should be used concisely

**Rule ID:** javascript:S6353

#### Why is this an issue?

A regular expression is a sequence of characters that specifies a match pattern in text. Among the most important concepts are:

*   Character classes: defines a set of characters, any one of which can occur in an input string for a match to succeed.
*   Quantifiers: used to specify how many instances of a character, group, or character class must be present in the input for a match.
*   Wildcard (`.`): matches all characters except line terminators (also matches them if the `s` flag is set).

Many of these features include shortcuts of widely used expressions, so there is more than one way to construct a regular expression to achieve the same results. For example, to match a two-digit number, one could write `[0-9]{2,2}` or `\d{2}`. The latter is not only shorter but easier to read and thus to maintain.

This rule recommends replacing some quantifiers and character classes with more concise equivalents:

*   `\d` for `[0-9]` and `\D` for `[^0-9]`
*   `\w` for `[A-Za-z0-9_]` and `\W` for `[^A-Za-z0-9_]`
*   `.` for character classes matching everything (e.g. `[\w\W]`, `[\d\D]`, or `[\s\S]` with `s` flag)
*   `x?` for `x{0,1}`, `x*` for `x{0,}`, `x+` for `x{1,}`, `x{N}` for `x{N,N}`

```
/a{1,}/;        // Noncompliant, '{1,}' quantifier is the same as '+'
/[A-Za-z0-9_]/; // Noncompliant, '\w' is equivalent
```

Use the more concise version to make the regex expression more readable.

```
/a+/;
/\w/;
```

<!-- agendo:scan-snapshot
{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"resources/canvas/agendo-work-session/markdown.mjs","version":1,"retrievedAt":"2026-12-16T06:07:37.459Z","analysisBranch":"main","analyzedAt":"2026-12-16T06:04:37.000Z","findings":[{"id":"d105a660-c97c-4e4f-8e7d-554d1d3a5722","rule":"javascript:S3358","severity":"MAJOR","message":"Extract this nested ternary operation into an independent statement.","path":"resources/canvas/agendo-work-session/markdown.mjs","resolved":true,"returned":true},{"id":"f5b47174-fc3a-4c5d-8625-65cfdffc4db4","rule":"javascript:S6353","severity":"MINOR","message":"Use concise character class syntax '\\w' instead of '[A-Za-z0-9_]'.","path":"resources/canvas/agendo-work-session/markdown.mjs","resolved":true,"returned":true}],"rules":[{"id":"javascript:S3358","title":"Ternary operators should not be nested","description":"#### Why is this an issue?\n\nNested ternaries are hard to read and can make the order of operations complex to understand.\n\n```\nfunction getReadableStatus(job) {\n  return job.isRunning() ? \"Running\" : job.hasErrors() ? \"Failed\" : \"Succeeded \";  // Noncompliant\n}\n```\n\nInstead, use another line to express the nested operation in a separate statement.\n\n```\nfunction getReadableStatus(job) {\n  if (job.isRunning()) {\n    return \"Running\";\n  }\n  return job.hasErrors() ? \"Failed\" : \"Succeeded\";\n}\n```\n\n##### Exceptions\n\nThis rule does not apply in JSX expressions to support conditional rendering and conditional attributes as long as the nesting happens in separate JSX expression containers, i.e. JSX elements embedding JavaScript code, as shown below:\n\n```\nreturn (\n\u003c>\n  {isLoading ? (\n    \u003cLoader active />\n  ) : (\n    \u003cPanel label={isEditing ? 'Open' : 'Not open'}>\n      \u003ca>{isEditing ? 'Close now' : 'Start now'}\u003c/a>\n      \u003cCheckbox onClick={!saving ? setSaving(saving => !saving) : null} />\n    \u003c/Panel>\n  )}\n\u003c/>\n);\n```\n\nIf you have nested ternaries in the same JSX expression container, refactor your logic into a separate function like that:\n\n```\nfunction myComponent(condition) {\n  if (condition \u003c 0) {\n    return '\u003cDownSign>it is negative\u003c/DownSign>';\n  } else if (condition > 0) {\n    return '\u003cUpSign>it is positive\u003c/UpSign>';\n  } else {\n    return '\u003cBarSign>it is zero\u003c/BarSign>';\n  }\n}\n\nreturn (\n  {myComponent(foo)}\n);\n```\n\n#### References\n\n##### Articles & blog posts\n\n*   Sonar - [Stop nesting ternaries in JavaScript](https://www.sonarsource.com/blog/stop-nesting-ternaries-javascript/)"},{"id":"javascript:S6353","title":"Regular expression quantifiers and character classes should be used concisely","description":"#### Why is this an issue?\n\nA regular expression is a sequence of characters that specifies a match pattern in text. Among the most important concepts are:\n\n*   Character classes: defines a set of characters, any one of which can occur in an input string for a match to succeed.\n*   Quantifiers: used to specify how many instances of a character, group, or character class must be present in the input for a match.\n*   Wildcard (`.`): matches all characters except line terminators (also matches them if the `s` flag is set).\n\nMany of these features include shortcuts of widely used expressions, so there is more than one way to construct a regular expression to achieve the same results. For example, to match a two-digit number, one could write `[0-9]{2,2}` or `\\d{2}`. The latter is not only shorter but easier to read and thus to maintain.\n\nThis rule recommends replacing some quantifiers and character classes with more concise equivalents:\n\n*   `\\d` for `[0-9]` and `\\D` for `[^0-9]`\n*   `\\w` for `[A-Za-z0-9_]` and `\\W` for `[^A-Za-z0-9_]`\n*   `.` for character classes matching everything (e.g. `[\\w\\W]`, `[\\d\\D]`, or `[\\s\\S]` with `s` flag)\n*   `x?` for `x{0,1}`, `x*` for `x{0,}`, `x+` for `x{1,}`, `x{N}` for `x{N,N}`\n\n```\n/a{1,}/;        // Noncompliant, '{1,}' quantifier is the same as '+'\n/[A-Za-z0-9_]/; // Noncompliant, '\\w' is equivalent\n```\n\nUse the more concise version to make the regex expression more readable.\n\n```\n/a+/;\n/\\w/;\n```"}]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"default","branch":null,"snapshot":{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"resources/canvas/agendo-work-session/markdown.mjs","version":1,"retrievedAt":"2026-12-16T06:07:37.459Z","analysisBranch":"main","analyzedAt":"2026-12-16T06:04:37.000Z","findings":[{"id":"d105a660-c97c-4e4f-8e7d-554d1d3a5722","rule":"javascript:S3358","severity":"MAJOR","message":"Extract this nested ternary operation into an independent statement.","path":"resources/canvas/agendo-work-session/markdown.mjs","resolved":true,"returned":true},{"id":"f5b47174-fc3a-4c5d-8625-65cfdffc4db4","rule":"javascript:S6353","severity":"MINOR","message":"Use concise character class syntax '\\w' instead of '[A-Za-z0-9_]'.","path":"resources/canvas/agendo-work-session/markdown.mjs","resolved":true,"returned":true}],"rules":[{"id":"javascript:S3358","title":"Ternary operators should not be nested","description":"#### Why is this an issue?\n\nNested ternaries are hard to read and can make the order of operations complex to understand.\n\n```\nfunction getReadableStatus(job) {\n  return job.isRunning() ? \"Running\" : job.hasErrors() ? \"Failed\" : \"Succeeded \";  // Noncompliant\n}\n```\n\nInstead, use another line to express the nested operation in a separate statement.\n\n```\nfunction getReadableStatus(job) {\n  if (job.isRunning()) {\n    return \"Running\";\n  }\n  return job.hasErrors() ? \"Failed\" : \"Succeeded\";\n}\n```\n\n##### Exceptions\n\nThis rule does not apply in JSX expressions to support conditional rendering and conditional attributes as long as the nesting happens in separate JSX expression containers, i.e. JSX elements embedding JavaScript code, as shown below:\n\n```\nreturn (\n\u003c\u003e\n  {isLoading ? (\n    \u003cLoader active /\u003e\n  ) : (\n    \u003cPanel label={isEditing ? 'Open' : 'Not open'}\u003e\n      \u003ca\u003e{isEditing ? 'Close now' : 'Start now'}\u003c/a\u003e\n      \u003cCheckbox onClick={!saving ? setSaving(saving =\u003e !saving) : null} /\u003e\n    \u003c/Panel\u003e\n  )}\n\u003c/\u003e\n);\n```\n\nIf you have nested ternaries in the same JSX expression container, refactor your logic into a separate function like that:\n\n```\nfunction myComponent(condition) {\n  if (condition \u003c 0) {\n    return '\u003cDownSign\u003eit is negative\u003c/DownSign\u003e';\n  } else if (condition \u003e 0) {\n    return '\u003cUpSign\u003eit is positive\u003c/UpSign\u003e';\n  } else {\n    return '\u003cBarSign\u003eit is zero\u003c/BarSign\u003e';\n  }\n}\n\nreturn (\n  {myComponent(foo)}\n);\n```\n\n#### References\n\n##### Articles & blog posts\n\n*   Sonar - [Stop nesting ternaries in JavaScript](https://www.sonarsource.com/blog/stop-nesting-ternaries-javascript/)"},{"id":"javascript:S6353","title":"Regular expression quantifiers and character classes should be used concisely","description":"#### Why is this an issue?\n\nA regular expression is a sequence of characters that specifies a match pattern in text. Among the most important concepts are:\n\n*   Character classes: defines a set of characters, any one of which can occur in an input string for a match to succeed.\n*   Quantifiers: used to specify how many instances of a character, group, or character class must be present in the input for a match.\n*   Wildcard (`.`): matches all characters except line terminators (also matches them if the `s` flag is set).\n\nMany of these features include shortcuts of widely used expressions, so there is more than one way to construct a regular expression to achieve the same results. For example, to match a two-digit number, one could write `[0-9]{2,2}` or `\\d{2}`. The latter is not only shorter but easier to read and thus to maintain.\n\nThis rule recommends replacing some quantifiers and character classes with more concise equivalents:\n\n*   `\\d` for `[0-9]` and `\\D` for `[^0-9]`\n*   `\\w` for `[A-Za-z0-9_]` and `\\W` for `[^A-Za-z0-9_]`\n*   `.` for character classes matching everything (e.g. `[\\w\\W]`, `[\\d\\D]`, or `[\\s\\S]` with `s` flag)\n*   `x?` for `x{0,1}`, `x*` for `x{0,}`, `x+` for `x{1,}`, `x{N}` for `x{N,N}`\n\n```\n/a{1,}/;        // Noncompliant, '{1,}' quantifier is the same as '+'\n/[A-Za-z0-9_]/; // Noncompliant, '\\w' is equivalent\n```\n\nUse the more concise version to make the regex expression more readable.\n\n```\n/a+/;\n/\\w/;\n```"}]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [x] [d105a660-c97c-4e4f-8e7d-554d1d3a5722] `javascript:S3358` — Extract this nested ternary operation into an independent statement. (resources/canvas/agendo-work-session/markdown.mjs)
- [x] [f5b47174-fc3a-4c5d-8625-65cfdffc4db4] `javascript:S6353` — Use concise character class syntax '\\w' instead of '\[A-Za-z0-9\_\]'. (resources/canvas/agendo-work-session/markdown.mjs)

### End Findings

- [x] Scan findings are resolved and cleared by the latest scanner results
- [x] Verify changes with local tests


## Work Log

### 2026-12-16T06:07:37.459Z - Scanner import

Scanner findings: 2 resolved, 0 open, 0 unknown. Status changed to completed.

### 2026-12-16T05:06:05.688Z - Scanner import

Scanner findings: 0 resolved, 2 open, 0 unknown.



### 2026-12-16T05:48:09.937Z

Replaced the verbose word-character class with /\w/ and extracted nested scheme selection into explicit if/else branches. Markdown renderer suite passes (57/57); node --check and git diff --check pass. Finding criteria remain unmet pending fresh scanner evidence.

req:sq032-markdown-readability-findings-20261216


## Resume Context

**Current state:** Applied local changes for the two imported findings (word character shorthand and nested ternary extraction). Markdown tests pass (57/57), syntax and whitespace checks pass. Finding checklist and scan-clearance criteria remain unmet because no fresh scan has verified them.

**Next step:** Continue remaining p2 todos and then p3. Use fresh full-project scan evidence to reconcile checklist status.

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-16T06:07:37.459Z. Scanner findings: 2 resolved, 0 open, 0 unknown.
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->

