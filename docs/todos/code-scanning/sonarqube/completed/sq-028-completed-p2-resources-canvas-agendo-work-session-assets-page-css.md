---
status: completed
priority: p2
issue_id: "sq-028"
tags: [code-scanning, sonarqube]
dependencies: []
scan_identity: d18964bdff35f617bc68a58a040870df4147ac17a9d7783db0e3c26e09d49ff4
scan_source: sonarqube
scan_scope: "sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351"
scan_grouping: file
scan_target: "resources/canvas/agendo-work-session/assets/page.css"
scan_refreshed_at: "2026-12-16T06:07:37.459Z"
scan_analysis_branch: "main"
scan_analyzed_at: "2026-12-16T06:04:37.000Z"
scan_review_required: false
---

# resources/canvas/agendo-work-session/assets/page.css

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-16T06:07:37.459Z

**Branch:** main

**Latest analysis reported by SonarQube:** 2026-12-16T06:04:37.000Z

1 reported; 0 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### File: resources/canvas/agendo-work-session/assets/page.css | Line: not reported

**Rule:** css:S4666

**Problem:** Duplicate selector ".history-controls", first used at line 100

**Severity:** MAJOR

[View finding 4d98c46e-f1c4-41c7-ad1e-18eec0bf722a](sonarqube-issue://open?key=4d98c46e-f1c4-41c7-ad1e-18eec0bf722a&project=JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351)

### Rule: Selectors should not be duplicated

**Rule ID:** css:S4666

#### How to fix it

To fix your code, either remove the duplicated selector or merge all declarations.

##### Noncompliant code example

```
p {
  color: blue;
  font-size: 16px;
}

p { /* Noncompliant: duplicated selector 'p', overwrites property 'color' */
  color: red;
}
```

##### Compliant solution

```
p {
  color: red;
  font-size: 16px;
}
```

#### References

##### Documentation

*   MDN - [CSS selectors](https://developer.mozilla.org/en-US/docs/Learn/CSS/Building_blocks/Selectors)
*   MDN - [Cascade, specificity, and inheritance](https://developer.mozilla.org/en-US/docs/Learn/CSS/Building_blocks/Cascade_and_inheritance)

#### Why is this an issue?

In CSS, when selectors are duplicated, the browser applies them in cascade. This means that if two selectors are identical, the second one takes precedence. However, if the declarations within the selectors are not conflicting, they will be combined.

This behavior can lead to unexpected results and make debugging more difficult, especially in larger stylesheets. Therefore, it’s generally recommended to avoid duplicating selectors.

The rule detects the following kinds of duplications:

*   within a list of selectors in a single rule set,
*   for duplicated selectors in different rule sets within a single stylesheet.

<!-- agendo:scan-snapshot
{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"resources/canvas/agendo-work-session/assets/page.css","version":1,"retrievedAt":"2026-12-16T06:07:37.459Z","analysisBranch":"main","analyzedAt":"2026-12-16T06:04:37.000Z","findings":[{"id":"4d98c46e-f1c4-41c7-ad1e-18eec0bf722a","rule":"css:S4666","severity":"MAJOR","message":"Duplicate selector \".history-controls\", first used at line 100","path":"resources/canvas/agendo-work-session/assets/page.css","resolved":true,"returned":true}],"rules":[{"id":"css:S4666","title":"Selectors should not be duplicated","description":"#### How to fix it\n\nTo fix your code, either remove the duplicated selector or merge all declarations.\n\n##### Noncompliant code example\n\n```\np {\n  color: blue;\n  font-size: 16px;\n}\n\np { /* Noncompliant: duplicated selector 'p', overwrites property 'color' */\n  color: red;\n}\n```\n\n##### Compliant solution\n\n```\np {\n  color: red;\n  font-size: 16px;\n}\n```\n\n#### References\n\n##### Documentation\n\n*   MDN - [CSS selectors](https://developer.mozilla.org/en-US/docs/Learn/CSS/Building_blocks/Selectors)\n*   MDN - [Cascade, specificity, and inheritance](https://developer.mozilla.org/en-US/docs/Learn/CSS/Building_blocks/Cascade_and_inheritance)\n\n#### Why is this an issue?\n\nIn CSS, when selectors are duplicated, the browser applies them in cascade. This means that if two selectors are identical, the second one takes precedence. However, if the declarations within the selectors are not conflicting, they will be combined.\n\nThis behavior can lead to unexpected results and make debugging more difficult, especially in larger stylesheets. Therefore, it’s generally recommended to avoid duplicating selectors.\n\nThe rule detects the following kinds of duplications:\n\n*   within a list of selectors in a single rule set,\n*   for duplicated selectors in different rule sets within a single stylesheet."}]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"default","branch":null,"snapshot":{"source":"sonarqube","scope":"sonarqube:a024a31a3c5ec4656c6314563ba7cb7c72d678035369907a8ce6c4d55efe9d74:JakeRoxs_agendo_0e06f1d4-7d6a-4e3c-98e8-6e6e2bbcf351","grouping":"file","target":"resources/canvas/agendo-work-session/assets/page.css","version":1,"retrievedAt":"2026-12-16T06:07:37.459Z","analysisBranch":"main","analyzedAt":"2026-12-16T06:04:37.000Z","findings":[{"id":"4d98c46e-f1c4-41c7-ad1e-18eec0bf722a","rule":"css:S4666","severity":"MAJOR","message":"Duplicate selector \".history-controls\", first used at line 100","path":"resources/canvas/agendo-work-session/assets/page.css","resolved":true,"returned":true}],"rules":[{"id":"css:S4666","title":"Selectors should not be duplicated","description":"#### How to fix it\n\nTo fix your code, either remove the duplicated selector or merge all declarations.\n\n##### Noncompliant code example\n\n```\np {\n  color: blue;\n  font-size: 16px;\n}\n\np { /* Noncompliant: duplicated selector 'p', overwrites property 'color' */\n  color: red;\n}\n```\n\n##### Compliant solution\n\n```\np {\n  color: red;\n  font-size: 16px;\n}\n```\n\n#### References\n\n##### Documentation\n\n*   MDN - [CSS selectors](https://developer.mozilla.org/en-US/docs/Learn/CSS/Building_blocks/Selectors)\n*   MDN - [Cascade, specificity, and inheritance](https://developer.mozilla.org/en-US/docs/Learn/CSS/Building_blocks/Cascade_and_inheritance)\n\n#### Why is this an issue?\n\nIn CSS, when selectors are duplicated, the browser applies them in cascade. This means that if two selectors are identical, the second one takes precedence. However, if the declarations within the selectors are not conflicting, they will be combined.\n\nThis behavior can lead to unexpected results and make debugging more difficult, especially in larger stylesheets. Therefore, it’s generally recommended to avoid duplicating selectors.\n\nThe rule detects the following kinds of duplications:\n\n*   within a list of selectors in a single rule set,\n*   for duplicated selectors in different rule sets within a single stylesheet."}]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [x] [4d98c46e-f1c4-41c7-ad1e-18eec0bf722a] `css:S4666` — Duplicate selector ".history-controls", first used at line 100 (resources/canvas/agendo-work-session/assets/page.css)

### End Findings

- [x] Scan findings are resolved and cleared by the latest scanner results
- [x] Verify changes with local tests


## Work Log

### 2026-12-16T06:07:37.459Z - Scanner import

Scanner findings: 1 resolved, 0 open, 0 unknown. Status changed to completed.

### 2026-12-16T05:06:05.688Z - Scanner import

Scanner findings: 0 resolved, 1 open, 0 unknown.



### 2026-12-16T05:46:37.059Z

Merged position:relative into the existing .history-controls rule and removed the duplicate selector; preserved the separate pre-existing .scan-resume CSS edits. Canvas and omnibox CSS tests pass (97/97), and git diff --check is clean. Scanner finding clearance remains unverified pending a fresh full-project scan.

req:sq028-merge-history-controls-css-20261216


## Resume Context

**Current state:** Consolidated the two `.history-controls` rules, preserving existing declarations and the unrelated `.scan-resume` styles. Canvas and omnibox tests pass (97/97), whitespace check is clean. Scanner-managed finding remains untouched; no fresh scan has confirmed clearance.

**Next step:** Continue p2 SonarQube todos and obtain fresh full-project scan evidence before marking this finding cleared or completing its todo.

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-16T06:07:37.459Z. Scanner findings: 1 resolved, 0 open, 0 unknown.
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->

