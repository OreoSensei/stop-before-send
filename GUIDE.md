## Bring a synthetic test case

Use `node demo.mjs sample.json` for machine-readable output. Supply an array in immutable ingest order. Use ten to a few hundred events for investigative replay. The reference implementation compares each dispatch with stop evidence and favors readability over throughput.

```json
[
  {"tenant":"t","contact":"c","campaign":"A","type":"dispatch","step":"1","id":"d","at":4,"lo":4,"hi":4},
  {"tenant":"t","contact":"c","campaign":"A","type":"reply","id":"r","at":7,"lo":3,"hi":3}
]
```

- Use a single consent epoch, one shared clock, nonnegative integer ticks and synthetic IDs of 1–40 ASCII letters, digits, underscores or hyphens.
- `at` is durable arrival. The inclusive event interval satisfies `lo <= hi <= at`. Dispatch requires `lo = hi = at`. For matching timestamps, array order breaks ties at ingest.
- Event types are `read`, `delivered`, `mirror`, `reply`, `optout` and `dispatch`. Only dispatch takes a `step`.
- Repeated tenant and event ID pairs must describe the same underlying event. Stale delivery receipts cannot restore permission. Conflicting IDs and unknown fields stop the replay.
- Keep all real contact data, credentials, conversation text and private events outside this example.

## Check a structured agent claim

Run `node review.mjs example.json` on a synthetic fixture. Replace the receipt ID there with K02 from `proof/pin.json` to see a genuine but irrelevant lookup rejected. A claim must include exactly five fields. Match the tenant and dispatch ID, specify the local action, use an audit value or explicit null for no dispatch, and provide a list of exact receipt IDs. Order does not matter. Duplicate and extra IDs fail.

- `MATCH` means the log and rules support this structured claim. It never authorizes sending.
- `REVIEW` preserves a genuine ambiguity. Both possible event orders are consistent with the log.
- `HOLD` means to withhold the claim because of inconsistent facts or citations.
- Exit 0 signals a match, 2 a review or hold, and 1 a file, input or execution error.

The offline checker trusts the original release’s rule mapping. It pins the image and the original bundle bytes. The official CLI replays retrievals independently. Neither procedure authenticates a real event log. Only public, fixed rule queries reach the MCP server during the rebuild. Never place a customer log or identifying details in this demo.

## Rebuild in a fresh directory

Run `npm ci --ignore-scripts --no-audit --no-fund` and then `npm run rebuild` in a checkout. The builder creates an isolated temporary home under `.work/`, stages only the five notes, and compares the fresh results with the committed evidence. The original `proof/` directory stays intact. The temporary home and fresh receipts are private. The original `node proof.mjs` builder still refuses to overwrite saved files. Use `npm run proof` as an alias for `npm run verify`.

Official references include the [box and mount workflow](https://www.knolo.dev/blog/knolo-box-export-and-mount-share-pinned-knowledge-image-without-rebuilding), [MCP reference](https://www.knolo.dev/docs/mcp) and [portable receipt guide](https://www.knolo.dev/blog/knolo-receipt-bundles-export-verify-cite-query-receipt-offline).
