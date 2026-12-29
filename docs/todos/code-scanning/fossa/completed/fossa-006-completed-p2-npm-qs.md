---
status: completed
priority: p2
issue_id: "fossa-006"
tags: [code-scanning, fossa]
dependencies: []
scan_identity: d73adc5cd0b01fe529d1108b0dfa076a394f52f4c5fd411b8a9524c65ba13ba3
scan_source: fossa
scan_scope: "https://app.fossa.com/#git+github.com/JakeRoxs/agendo"
scan_grouping: package
scan_target: "npm:qs"
scan_branch: "dev"
scan_revision: "e98d507b2b660d2b6565c665776493fa5eb67be1"
scan_refreshed_at: "2026-12-14T09:58:29.991Z"
scan_analysis_branch: "dev"
scan_review_required: false
---

# npm:qs

Review these scanner findings and verify any fix before completing this todo.

<!-- agendo:scan-evidence:start -->
## Scanner Evidence

**Retrieved:** 2026-12-14T09:58:29.991Z

**Branch:** dev

**Revision:** e98d507b2b660d2b6565c665776493fa5eb67be1

**Scan verification:** Full-project scan 143086902 completed at 2026-12-28T23:44:10.586Z for revision e98d507b2b660d2b6565c665776493fa5eb67be1.

0 reported; 1 not returned. This retrieves existing scanner results, not a new analysis.

### Affected Locations

#### Package: npm:qs@6.16.1

**Rule:** vulnerability

**Problem:** Improper Encoding or Escaping of Output \#\#\# Summary \`qs.stringify\` with \`allowEmptyArrays: true\` writes the key of an empty array without encoding it, even though keys are encoded by default. A key that contains \`&\` (or the configured \`delimiter\`), \`=\`, or \`\#\` therefore becomes query string syntax instead of data, so a caller-supplied key name can add parameters to the serialized query string, or cut it short. \#\#\# Details In \`lib/stringify.js\`, the \`allowEmptyArrays\` branch returns \`adjustedPrefix + '\[\]'\` early, before the code that passes every other key through \`encoder\` and \`formatter\`. So \`\{ "x&k=v": \["1"\] \}\` serializes as \`x%26k%3Dv%5B0%5D=1\`, but \`\{ "x&k=v": \[\] \}\` serializes as \`x&k=v\[\]\`. The early return applies at any depth (\`\{ "a": \{ "b&k=v": \[\] \} \}\` gives \`a\[b&k=v\]\[\]\`), under every \`arrayFormat\`, with \`allowDots\`, and with a custom \`encoder\`, which is never called for that key. With \`encode: false\` or \`encodeValuesOnly: true\`, keys are intentionally left unencoded on every path; those configurations are not affected. \#\#\#\# PoC \`\`\`js var qs = require("qs"); var query = qs.stringify(\{ q: "hi", "x&apiKey=evil&y": \[\] \}, \{ allowEmptyArrays: true \}); // "q=hi&x&apiKey=evil&y\[\]" qs.parse(query); // \{ q: "hi", x: "", apiKey: "evil", y: \[""\] \} qs.stringify(\{ "x\#": \[\], z: "1" \}, \{ allowEmptyArrays: true \}); // "x\#\[\]&z=1": in a URL, everything after "\#" becomes the fragment \`\`\` \#\#\#\# Fix Applied in 234d505 on \`main\` and released as v6.17.0, and backported to v6.16.2, v6.15.4, v6.14.3, v6.13.4, and v6.12.6: the key of an empty array goes through \`encoder\` and \`formatter\` exactly as the key of any other value does, so \`\{ "x&apiKey=evil&y": \[\] \}\` now serializes as \`x%26apiKey%3Devil%26y\[\]\`. Keys that need no encoding serialize as before, with two exceptions that match every other path: the brackets of a nested key are now encoded (\`a\[b\]\[\]\` becomes \`a%5Bb%5D\[\]\`, which \`qs.parse\` reads identically), and with \`encodeDotInKeys\`, a dot in the key becomes \`%252E\` instead of \`%2E\` (which \`decodeDotInKeys\` previously misread as nesting). \#\#\# Affected versions - \`\>=6.12.0 \<6.12.6\`, fixed in v6.12.6 - \`\>=6.13.0 \<6.13.4\`, fixed in v6.13.4 - \`\>=6.14.0 \<6.14.3\`, fixed in v6.14.3 - \`\>=6.15.0 \<6.15.4\`, fixed in v6.15.4 - \`\>=6.16.0 \<6.16.2\`, fixed in v6.16.2 v6.17.0 and later are not affected. \`allowEmptyArrays\` was introduced in f22b2bc and first shipped in v6.12.0, with this early return. Earlier versions have no \`allowEmptyArrays\` option and are not affected. \#\#\# Impact An application that passes an object whose key names come from untrusted input to \`qs.stringify\` with \`allowEmptyArrays: true\` (for example, to forward a parsed JSON body or user-selected fields to an upstream service) can have parameters injected into the resulting query string. The injected parameters are not keys of the object, so deleting or overwriting a key on the object (such as setting a trusted \`apiKey\` after copying the user's fields) does not remove them; whether the attacker's value or the application's wins depends on how the receiving side handles a duplicate parameter. A \`\#\` in such a key ends the query string early when the result is placed in a URL. \`allowEmptyArrays\` is off by default, and only keys whose value (after any \`filter\`) is an empty array are affected.

**Severity:** medium

**Observation:** Cleared because it was absent from the latest successful result.

[View finding vulnerability:24188933](<https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/vulnerability/24188933?revisionScanId=137410164>)

<!-- agendo:scan-snapshot
{"source":"fossa","scope":"https://app.fossa.com/#git+github.com/JakeRoxs/agendo","grouping":"package","target":"npm:qs","branch":"dev","revision":"e98d507b2b660d2b6565c665776493fa5eb67be1","version":1,"retrievedAt":"2026-12-14T09:58:29.991Z","analysisBranch":"dev","scanEvidence":{"scanId":"143086902","scanType":"project","scannedAt":"2026-12-28T23:44:10.586Z","revision":"e98d507b2b660d2b6565c665776493fa5eb67be1"},"findings":[{"id":"vulnerability:24188933","rule":"vulnerability","severity":"medium","message":"Improper Encoding or Escaping of Output\n\n### Summary\n\n\n\n`qs.stringify` with `allowEmptyArrays: true` writes the key of an empty array without encoding it, even though keys are encoded by default. A key that contains `&` (or the configured `delimiter`), `=`, or `#` therefore becomes query string syntax instead of data, so a caller-supplied key name can add parameters to the serialized query string, or cut it short.\n\n\n\n### Details\n\n\n\nIn `lib/stringify.js`, the `allowEmptyArrays` branch returns `adjustedPrefix + '[]'` early, before the code that passes every other key through `encoder` and `formatter`. So `{ \"x&k=v\": [\"1\"] }` serializes as `x%26k%3Dv%5B0%5D=1`, but `{ \"x&k=v\": [] }` serializes as `x&k=v[]`. The early return applies at any depth (`{ \"a\": { \"b&k=v\": [] } }` gives `a[b&k=v][]`), under every `arrayFormat`, with `allowDots`, and with a custom `encoder`, which is never called for that key. With `encode: false` or `encodeValuesOnly: true`, keys are intentionally left unencoded on every path; those configurations are not affected.\n\n\n\n#### PoC\n\n\n\n```js\n\n\n\nvar qs = require(\"qs\");\n\n\n\nvar query = qs.stringify({ q: \"hi\", \"x&apiKey=evil&y\": [] }, { allowEmptyArrays: true });\n\n\n\n// \"q=hi&x&apiKey=evil&y[]\"\n\n\n\nqs.parse(query);\n\n\n\n// { q: \"hi\", x: \"\", apiKey: \"evil\", y: [\"\"] }\n\n\n\nqs.stringify({ \"x#\": [], z: \"1\" }, { allowEmptyArrays: true });\n\n\n\n// \"x#[]&z=1\": in a URL, everything after \"#\" becomes the fragment\n\n\n\n```\n\n\n\n#### Fix\n\n\n\nApplied in 234d505 on `main` and released as v6.17.0, and backported to v6.16.2, v6.15.4, v6.14.3, v6.13.4, and v6.12.6: the key of an empty array goes through `encoder` and `formatter` exactly as the key of any other value does, so `{ \"x&apiKey=evil&y\": [] }` now serializes as `x%26apiKey%3Devil%26y[]`. Keys that need no encoding serialize as before, with two exceptions that match every other path: the brackets of a nested key are now encoded (`a[b][]` becomes `a%5Bb%5D[]`, which `qs.parse` reads identically), and with `encodeDotInKeys`, a dot in the key becomes `%252E` instead of `%2E` (which `decodeDotInKeys` previously misread as nesting).\n\n\n\n### Affected versions\n\n\n\n- `>=6.12.0 \u003c6.12.6`, fixed in v6.12.6\n\n\n\n- `>=6.13.0 \u003c6.13.4`, fixed in v6.13.4\n\n\n\n- `>=6.14.0 \u003c6.14.3`, fixed in v6.14.3\n\n\n\n- `>=6.15.0 \u003c6.15.4`, fixed in v6.15.4\n\n\n\n- `>=6.16.0 \u003c6.16.2`, fixed in v6.16.2\n\n\n\nv6.17.0 and later are not affected.\n\n\n\n`allowEmptyArrays` was introduced in f22b2bc and first shipped in v6.12.0, with this early return. Earlier versions have no `allowEmptyArrays` option and are not affected.\n\n\n\n### Impact\n\n\n\nAn application that passes an object whose key names come from untrusted input to `qs.stringify` with `allowEmptyArrays: true` (for example, to forward a parsed JSON body or user-selected fields to an upstream service) can have parameters injected into the resulting query string. The injected parameters are not keys of the object, so deleting or overwriting a key on the object (such as setting a trusted `apiKey` after copying the user's fields) does not remove them; whether the attacker's value or the application's wins depends on how the receiving side handles a duplicate parameter. A `#` in such a key ends the query string early when the result is placed in a URL. `allowEmptyArrays` is off by default, and only keys whose value (after any `filter`) is an empty array are affected.","path":"npm:qs@6.16.1","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/vulnerability/24188933?revisionScanId=137410164","returned":false}],"rules":[],"clearedIds":["vulnerability:24188933"]}
-->
<!-- agendo:scan-branches
{"version":1,"lanes":[{"key":"b:main","branch":"main","snapshot":{"source":"fossa","scope":"https://app.fossa.com/#git+github.com/JakeRoxs/agendo","grouping":"package","target":"npm:qs","branch":"main","revision":"126b76fa36d1cd4e28298770b8705e8f3ca23e13","version":1,"retrievedAt":"2026-12-23T00:33:55.607Z","analysisBranch":"main","scanEvidence":{"scanId":"141080536","scanType":"project","scannedAt":"2026-12-20T03:50:56.497Z","revision":"126b76fa36d1cd4e28298770b8705e8f3ca23e13"},"findings":[{"id":"vulnerability:24188933","rule":"vulnerability","severity":"medium","message":"Improper Encoding or Escaping of Output\n\n### Summary\n\n\n\n`qs.stringify` with `allowEmptyArrays: true` writes the key of an empty array without encoding it, even though keys are encoded by default. A key that contains `&` (or the configured `delimiter`), `=`, or `#` therefore becomes query string syntax instead of data, so a caller-supplied key name can add parameters to the serialized query string, or cut it short.\n\n\n\n### Details\n\n\n\nIn `lib/stringify.js`, the `allowEmptyArrays` branch returns `adjustedPrefix + '[]'` early, before the code that passes every other key through `encoder` and `formatter`. So `{ \"x&k=v\": [\"1\"] }` serializes as `x%26k%3Dv%5B0%5D=1`, but `{ \"x&k=v\": [] }` serializes as `x&k=v[]`. The early return applies at any depth (`{ \"a\": { \"b&k=v\": [] } }` gives `a[b&k=v][]`), under every `arrayFormat`, with `allowDots`, and with a custom `encoder`, which is never called for that key. With `encode: false` or `encodeValuesOnly: true`, keys are intentionally left unencoded on every path; those configurations are not affected.\n\n\n\n#### PoC\n\n\n\n```js\n\n\n\nvar qs = require(\"qs\");\n\n\n\nvar query = qs.stringify({ q: \"hi\", \"x&apiKey=evil&y\": [] }, { allowEmptyArrays: true });\n\n\n\n// \"q=hi&x&apiKey=evil&y[]\"\n\n\n\nqs.parse(query);\n\n\n\n// { q: \"hi\", x: \"\", apiKey: \"evil\", y: [\"\"] }\n\n\n\nqs.stringify({ \"x#\": [], z: \"1\" }, { allowEmptyArrays: true });\n\n\n\n// \"x#[]&z=1\": in a URL, everything after \"#\" becomes the fragment\n\n\n\n```\n\n\n\n#### Fix\n\n\n\nApplied in 234d505 on `main` and released as v6.17.0, and backported to v6.16.2, v6.15.4, v6.14.3, v6.13.4, and v6.12.6: the key of an empty array goes through `encoder` and `formatter` exactly as the key of any other value does, so `{ \"x&apiKey=evil&y\": [] }` now serializes as `x%26apiKey%3Devil%26y[]`. Keys that need no encoding serialize as before, with two exceptions that match every other path: the brackets of a nested key are now encoded (`a[b][]` becomes `a%5Bb%5D[]`, which `qs.parse` reads identically), and with `encodeDotInKeys`, a dot in the key becomes `%252E` instead of `%2E` (which `decodeDotInKeys` previously misread as nesting).\n\n\n\n### Affected versions\n\n\n\n- `\u003e=6.12.0 \u003c6.12.6`, fixed in v6.12.6\n\n\n\n- `\u003e=6.13.0 \u003c6.13.4`, fixed in v6.13.4\n\n\n\n- `\u003e=6.14.0 \u003c6.14.3`, fixed in v6.14.3\n\n\n\n- `\u003e=6.15.0 \u003c6.15.4`, fixed in v6.15.4\n\n\n\n- `\u003e=6.16.0 \u003c6.16.2`, fixed in v6.16.2\n\n\n\nv6.17.0 and later are not affected.\n\n\n\n`allowEmptyArrays` was introduced in f22b2bc and first shipped in v6.12.0, with this early return. Earlier versions have no `allowEmptyArrays` option and are not affected.\n\n\n\n### Impact\n\n\n\nAn application that passes an object whose key names come from untrusted input to `qs.stringify` with `allowEmptyArrays: true` (for example, to forward a parsed JSON body or user-selected fields to an upstream service) can have parameters injected into the resulting query string. The injected parameters are not keys of the object, so deleting or overwriting a key on the object (such as setting a trusted `apiKey` after copying the user's fields) does not remove them; whether the attacker's value or the application's wins depends on how the receiving side handles a duplicate parameter. A `#` in such a key ends the query string early when the result is placed in a URL. `allowEmptyArrays` is off by default, and only keys whose value (after any `filter`) is an empty array are affected.","path":"npm:qs@6.16.1","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/vulnerability/24188933?revisionScanId=137410164","returned":false}],"rules":[],"clearedIds":["vulnerability:24188933"]}},{"key":"b:dev","branch":"dev","snapshot":{"source":"fossa","scope":"https://app.fossa.com/#git+github.com/JakeRoxs/agendo","grouping":"package","target":"npm:qs","branch":"dev","revision":"e98d507b2b660d2b6565c665776493fa5eb67be1","version":1,"retrievedAt":"2026-12-14T09:58:29.991Z","analysisBranch":"dev","scanEvidence":{"scanId":"143086902","scanType":"project","scannedAt":"2026-12-28T23:44:10.586Z","revision":"e98d507b2b660d2b6565c665776493fa5eb67be1"},"findings":[{"id":"vulnerability:24188933","rule":"vulnerability","severity":"medium","message":"Improper Encoding or Escaping of Output\n\n### Summary\n\n\n\n`qs.stringify` with `allowEmptyArrays: true` writes the key of an empty array without encoding it, even though keys are encoded by default. A key that contains `&` (or the configured `delimiter`), `=`, or `#` therefore becomes query string syntax instead of data, so a caller-supplied key name can add parameters to the serialized query string, or cut it short.\n\n\n\n### Details\n\n\n\nIn `lib/stringify.js`, the `allowEmptyArrays` branch returns `adjustedPrefix + '[]'` early, before the code that passes every other key through `encoder` and `formatter`. So `{ \"x&k=v\": [\"1\"] }` serializes as `x%26k%3Dv%5B0%5D=1`, but `{ \"x&k=v\": [] }` serializes as `x&k=v[]`. The early return applies at any depth (`{ \"a\": { \"b&k=v\": [] } }` gives `a[b&k=v][]`), under every `arrayFormat`, with `allowDots`, and with a custom `encoder`, which is never called for that key. With `encode: false` or `encodeValuesOnly: true`, keys are intentionally left unencoded on every path; those configurations are not affected.\n\n\n\n#### PoC\n\n\n\n```js\n\n\n\nvar qs = require(\"qs\");\n\n\n\nvar query = qs.stringify({ q: \"hi\", \"x&apiKey=evil&y\": [] }, { allowEmptyArrays: true });\n\n\n\n// \"q=hi&x&apiKey=evil&y[]\"\n\n\n\nqs.parse(query);\n\n\n\n// { q: \"hi\", x: \"\", apiKey: \"evil\", y: [\"\"] }\n\n\n\nqs.stringify({ \"x#\": [], z: \"1\" }, { allowEmptyArrays: true });\n\n\n\n// \"x#[]&z=1\": in a URL, everything after \"#\" becomes the fragment\n\n\n\n```\n\n\n\n#### Fix\n\n\n\nApplied in 234d505 on `main` and released as v6.17.0, and backported to v6.16.2, v6.15.4, v6.14.3, v6.13.4, and v6.12.6: the key of an empty array goes through `encoder` and `formatter` exactly as the key of any other value does, so `{ \"x&apiKey=evil&y\": [] }` now serializes as `x%26apiKey%3Devil%26y[]`. Keys that need no encoding serialize as before, with two exceptions that match every other path: the brackets of a nested key are now encoded (`a[b][]` becomes `a%5Bb%5D[]`, which `qs.parse` reads identically), and with `encodeDotInKeys`, a dot in the key becomes `%252E` instead of `%2E` (which `decodeDotInKeys` previously misread as nesting).\n\n\n\n### Affected versions\n\n\n\n- `\u003e=6.12.0 \u003c6.12.6`, fixed in v6.12.6\n\n\n\n- `\u003e=6.13.0 \u003c6.13.4`, fixed in v6.13.4\n\n\n\n- `\u003e=6.14.0 \u003c6.14.3`, fixed in v6.14.3\n\n\n\n- `\u003e=6.15.0 \u003c6.15.4`, fixed in v6.15.4\n\n\n\n- `\u003e=6.16.0 \u003c6.16.2`, fixed in v6.16.2\n\n\n\nv6.17.0 and later are not affected.\n\n\n\n`allowEmptyArrays` was introduced in f22b2bc and first shipped in v6.12.0, with this early return. Earlier versions have no `allowEmptyArrays` option and are not affected.\n\n\n\n### Impact\n\n\n\nAn application that passes an object whose key names come from untrusted input to `qs.stringify` with `allowEmptyArrays: true` (for example, to forward a parsed JSON body or user-selected fields to an upstream service) can have parameters injected into the resulting query string. The injected parameters are not keys of the object, so deleting or overwriting a key on the object (such as setting a trusted `apiKey` after copying the user's fields) does not remove them; whether the attacker's value or the application's wins depends on how the receiving side handles a duplicate parameter. A `#` in such a key ends the query string early when the result is placed in a URL. `allowEmptyArrays` is off by default, and only keys whose value (after any `filter`) is an empty array are affected.","path":"npm:qs@6.16.1","url":"https://app.fossa.com/projects/git%2Bgithub.com%2FJakeRoxs%2Fagendo/refs/branch/main/bdda9af5d3b682a94b78bc2836efbfdfdba95f68/issues/vulnerability/24188933?revisionScanId=137410164","returned":false}],"rules":[],"clearedIds":["vulnerability:24188933"]}}]}
--><!-- agendo:scan-evidence:end -->

## Acceptance Criteria

### Findings

- [x] [vulnerability:24188933] `vulnerability` — Improper Encoding or Escaping of Output \#\#\# Summary \`qs.stringify\` with \`allowEmptyArrays: true\` writes the key of an empty array without encoding it, even though keys are encoded by default. A key that contains \`&\` (or the configured \`delimiter\`), \`=\`, or \`\#\` therefore becomes query string syntax instead of data, so a caller-supplied key name can add parameters to the serialized query string, or cut it short. \#\#\# Details In \`lib/stringify.js\`, the \`allowEmptyArrays\` branch returns \`adjustedPrefix + '\[\]'\` early, before the code that passes every other key through \`encoder\` and \`formatter\`. So \`\{ "x&k=v": \["1"\] \}\` serializes as \`x%26k%3Dv%5B0%5D=1\`, but \`\{ "x&k=v": \[\] \}\` serializes as \`x&k=v\[\]\`. The early return applies at any depth (\`\{ "a": \{ "b&k=v": \[\] \} \}\` gives \`a\[b&k=v\]\[\]\`), under every \`arrayFormat\`, with \`allowDots\`, and with a custom \`encoder\`, which is never called for that key. With \`encode: false\` or \`encodeValuesOnly: true\`, keys are intentionally left unencoded on every path; those configurations are not affected. \#\#\#\# PoC \`\`\`js var qs = require("qs"); var query = qs.stringify(\{ q: "hi", "x&apiKey=evil&y": \[\] \}, \{ allowEmptyArrays: true \}); // "q=hi&x&apiKey=evil&y\[\]" qs.parse(query); // \{ q: "hi", x: "", apiKey: "evil", y: \[""\] \} qs.stringify(\{ "x\#": \[\], z: "1" \}, \{ allowEmptyArrays: true \}); // "x\#\[\]&z=1": in a URL, everything after "\#" becomes the fragment \`\`\` \#\#\#\# Fix Applied in 234d505 on \`main\` and released as v6.17.0, and backported to v6.16.2, v6.15.4, v6.14.3, v6.13.4, and v6.12.6: the key of an empty array goes through \`encoder\` and \`formatter\` exactly as the key of any other value does, so \`\{ "x&apiKey=evil&y": \[\] \}\` now serializes as \`x%26apiKey%3Devil%26y\[\]\`. Keys that need no encoding serialize as before, with two exceptions that match every other path: the brackets of a nested key are now encoded (\`a\[b\]\[\]\` becomes \`a%5Bb%5D\[\]\`, which \`qs.parse\` reads identically), and with \`encodeDotInKeys\`, a dot in the key becomes \`%252E\` instead of \`%2E\` (which \`decodeDotInKeys\` previously misread as nesting). \#\#\# Affected versions - \`\>=6.12.0 \<6.12.6\`, fixed in v6.12.6 - \`\>=6.13.0 \<6.13.4\`, fixed in v6.13.4 - \`\>=6.14.0 \<6.14.3\`, fixed in v6.14.3 - \`\>=6.15.0 \<6.15.4\`, fixed in v6.15.4 - \`\>=6.16.0 \<6.16.2\`, fixed in v6.16.2 v6.17.0 and later are not affected. \`allowEmptyArrays\` was introduced in f22b2bc and first shipped in v6.12.0, with this early return. Earlier versions have no \`allowEmptyArrays\` option and are not affected. \#\#\# Impact An application that passes an object whose key names come from untrusted input to \`qs.stringify\` with \`allowEmptyArrays: true\` (for example, to forward a parsed JSON body or user-selected fields to an upstream service) can have parameters injected into the resulting query string. The injected parameters are not keys of the object, so deleting or overwriting a key on the object (such as setting a trusted \`apiKey\` after copying the user's fields) does not remove them; whether the attacker's value or the application's wins depends on how the receiving side handles a duplicate parameter. A \`\#\` in such a key ends the query string early when the result is placed in a URL. \`allowEmptyArrays\` is off by default, and only keys whose value (after any \`filter\`) is an empty array are affected. (npm:qs@6.16.1) (not returned) — main: cleared · dev: cleared

### End Findings

- [x] Scan findings are resolved and cleared by the latest scanner results
- [ ] Verify changes with local tests


## Work Log

### 2026-12-14T09:58:29.991Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 1 cleared (not returned).

### 2026-12-23T00:33:55.607Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 1 cleared (not returned). Status changed to completed.

### 2026-12-13T23:07:38.006Z - Scanner import

Scanner findings: 0 resolved, 0 open, 1 unknown.

### 2026-12-14T09:58:29.991Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 1 cleared (not returned). Status changed to completed.

### 2026-12-14T09:58:29.991Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 1 cleared (not returned).

### 2026-12-14T09:44:38.254Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 1 cleared (not returned).

### 2026-12-14T06:17:56.433Z - Scanner import

Scanner findings: 0 resolved, 0 open, 0 unknown, 1 cleared (not returned).

### 2026-12-14T05:31:19.887Z - Scanner import

Scanner findings: 0 resolved, 0 open, 1 unknown.



### 2026-12-14T10:01:12.513Z

Moved to ready after verified full-project dev scan 137548899 for revision 1f58896 recorded the tracked finding as absent. Local-test verification remains unchecked.

req:fossa015-ready-after-current-dev-scan-2026-12-14

### From fossa-015 — Resume Context


## Resume Context

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-14T09:58:29.991Z. Scanner findings: 0 resolved, 0 open, 0 unknown, 1 cleared (not returned).
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->

### From fossa-006 — Resume Context (superseded by consolidation)

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-23T00:33:55.607Z. Scanner findings: 0 resolved, 0 open, 0 unknown, 1 cleared (not returned).
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->

<!-- agendo:scan-resume:start -->
**Current state:** Scanner results retrieved at 2026-12-14T09:58:29.991Z. Scanner findings: 0 resolved, 0 open, 0 unknown, 1 cleared (not returned).
**Next step:** All findings and recorded acceptance criteria are satisfied.
<!-- agendo:scan-resume:end -->


## Merged Source History

This todo consolidates 2 scanner todos for `npm:qs`:
- **fossa-006** (main, `npm:qs@6.16.1`, completed, refreshed 2026-12-23T00:33:55.607Z)
- **fossa-015** (dev, `npm:qs@6.16.1`, completed, refreshed 2026-12-14T09:58:29.991Z)

Original human-authored sections are preserved verbatim below for reversibility. Removing this section restores the original file set.

### From fossa-015 — Work Log
