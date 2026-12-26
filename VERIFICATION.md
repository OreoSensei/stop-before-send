# Checking the evidence

The pack uses Node 20 or later. The recorded run used Node 22.23.5, npm 11.21.3, Knolo Box 0.1.2, MCP 0.2.4, CLI 6.2.11, Core 6.2.4 and Tools 0.2.2. The package lock preserves the dependency versions.

## Results

| Rule | Exact phrase | Hits | Export | Verification | Citation |
| --- | --- | --- | --- | --- | --- |
| K01 | delayed evidence | 1 | [receipt](proof/K01.receipt.json) | [verify](proof/K01.verify.json) | [cite](proof/K01.cite.json) |
| K02 | reply suppression | 1 | [receipt](proof/K02.receipt.json) | [verify](proof/K02.verify.json) | [cite](proof/K02.cite.json) |
| K03 | opt-out scope | 1 | [receipt](proof/K03.receipt.json) | [verify](proof/K03.verify.json) | [cite](proof/K03.cite.json) |
| K04 | receipt and duplicate | 1 | [receipt](proof/K04.receipt.json) | [verify](proof/K04.verify.json) | [cite](proof/K04.cite.json) |
| K05 | dispatch fence | 1 | [receipt](proof/K05.receipt.json) | [verify](proof/K05.verify.json) | [cite](proof/K05.cite.json) |

## Run without downloading packages

~~~sh
node --test test.mjs explorer-test.mjs decision-test.mjs
node explorer.mjs --check
node check-pack.mjs
~~~

The 17 tests include 33,750 comparisons of two independent stops with enumerated possible event times, all 20 wrong rule substitutions, 330 interval cases, all 24 orderings of a delivery event fixture and 1,188 interactive combinations in an in-memory document. The file check compares source hashes, receipt identities, distinct authorized hits, policy, image, state root and the receipt hash in each citation. It is a consistency check. For independent replay use the official CLI below.

## Replay all five

After the install below, use `npm run verify` to run the offline checks, compare official verification and citation output for each rule, and test a one-byte change to a temporary image copy. The separately implemented `npm run rebuild` makes fresh calls over stdio MCP and compares the results. The original files remain unchanged.

## Replay the first receipt

From the pack root, install the pinned dependencies from npm once. All retrieval and replay work runs locally.

~~~sh
npm ci --ignore-scripts --no-audit --no-fund
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify proof/K01.receipt.json --pack proof/skills.v5
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite proof/K01.receipt.json --pack proof/skills.v5
~~~

Replace `K01` with `K02` through `K05` for the other four checks. Each receipt should replay against the same image and state root. Preserve the receipt bytes because the citation refers to their exact SHA-256 hash. These checks alone cannot establish the truth of a source note or guarantee delivery behavior in a real service.

### Recorded verification

~~~json
{
  "ok": true,
  "version": "knolo-receipt-bundle-v1",
  "type": "openclaw-knolo-query-v1",
  "receiptId": "qr_ed367988fd1645988e8ea1b5",
  "byteSha256": "272fc71aed726f7feff9e2299bfe68b5740a5c14a7847f8ef54e2033bb3a85a7",
  "stateRoot": "sha256-2acc202ecab907e30f4dfbabdfb7f207592dce78475b0a4c2dbc47d4c9887d37",
  "principal": "box:reader",
  "redactedCaller": true,
  "integrity": "record-and-replay",
  "decision": "allow"
}
~~~

### Recorded citation

~~~json
{
  "version": "knolo-verified-answer-v1",
  "bundleSha256": "sha256-0b3ddc41a7df279c9a4ad32010782cf57f3c64e58fd72325e832c302cf3bf634",
  "pack": {
    "byteSha256": "272fc71aed726f7feff9e2299bfe68b5740a5c14a7847f8ef54e2033bb3a85a7",
    "stateRoot": "sha256-2acc202ecab907e30f4dfbabdfb7f207592dce78475b0a4c2dbc47d4c9887d37"
  }
}
~~~
