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

## Rebuild in a fresh directory

Keep the included `proof` directory intact. To make a new image and new receipts, copy only `package.json`, `package-lock.json`, `proof.mjs` and `knowledge/` into a new empty folder. Run these commands in the new folder.

~~~sh
npm ci --ignore-scripts --no-audit --no-fund
node proof.mjs
~~~

The builder uses a temporary home under `.work/` with the five synthetic source notes only. It stages each note in its own skill folder, builds a V5 image and calls the MCP search tool over local standard input and output. It uses the installed CLI to export, verify and cite every search. It stops if a receipt does not match the pin, if an unexpected local path appears or if a previous `proof/` directory exists. A rebuild can produce different bytes. Never combine a rebuilt image with the original receipts. Keep your temporary home and dependencies private.

Official references include the [box and mount workflow](https://www.knolo.dev/blog/knolo-box-export-and-mount-share-pinned-knowledge-image-without-rebuilding), [MCP reference](https://www.knolo.dev/docs/mcp) and [portable receipt guide](https://www.knolo.dev/blog/knolo-receipt-bundles-export-verify-cite-query-receipt-offline).
