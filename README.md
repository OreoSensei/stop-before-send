# Stop Before Send

**Which reminders could a worker have stopped, and which ones only look preventable in hindsight?**

A customer replies at tick 3. A reminder goes out at tick 4. The webhook arrives at tick 7. The reminder ran after the reply, yet the worker had no evidence of that reply at dispatch. A second stop has a less precise timestamp. This example preserves the difference between a confirmed ordering and an ambiguous one.

This is an original, synthetic Lane 3 source pack for [Knolo challenge #294](https://github.com/HiveForensics-AI/knolo-core/issues/294). An AI agent built and tested the notes, simulator, receipt workflow and documentation. This pack is licensed under [Apache-2.0](LICENSE). It contains only synthetic data.

## Try the local replay

Open **explorer.html** directly. Nothing is uploaded. The offline explorer contains the same engine and five notes as the command-line version. Select the rule beside a decision to read its source.

1. Keep the first campaign B dispatch at tick 6. The opt-out could have happened anywhere from tick 5 to 8. Moving the latest stop to 6 makes the finding definite.
2. Move the earliest stop to 7. The latest bound follows it. Both bounds now fall after dispatch. The finding changes even though the local decision is unchanged.
3. Switch to a reply to campaign A. The stop is now specific to A. Even a reply that predates B cannot suppress B.

For Node 20 or newer, no packages are needed for the replay or its tests.

```sh
node demo.mjs
node --test test.mjs explorer-test.mjs
node explorer.mjs --check
```

Run `node explorer.mjs` after editing the policy, engine, fixtures, UI or template. The check compares the generated page with its sources. The UI tests exercise the interaction logic through a minimal in-memory document. They do not grade browser rendering.

## Read the results

| Job | Local decision | Retrospective finding | Why |
| --- | --- | --- | --- |
| a1 | Would send | Definite late stop | The reply arrived three ticks after this decision. |
| b1 | Would send | Uncertain | The opt-out interval straddles dispatch. |
| a2 | Suppress | No dispatch | The A reply is already recorded. |
| b2 | Would send | Definite late stop | Even the latest opt-out time precedes this decision. |
| b3 | Suppress | No dispatch | The contact-wide stop is now known. |
| c1 | Would send | No stop in log | Another contact remains independent. |
| retry | Duplicate | No dispatch | The same contact, campaign and step already ran. |

The two late stops and one ambiguous ordering describe timing alone. The example cannot establish legal compliance, real provider delivery or permission to contact anyone. It creates one review handoff. It never sends a message.

## Five rules you can verify

| Rule | Search phrase | Decision protected |
| --- | --- | --- |
| [K01](knowledge/01-event-clock.md) | delayed evidence | Distinguish a late stop from an uncertain ordering. |
| [K02](knowledge/02-reply.md) | reply suppression | End one sequence and open one handoff. |
| [K03](knowledge/03-stop.md) | opt-out scope | Suppress every campaign for one contact in one tenant. |
| [K04](knowledge/04-receipts.md) | receipt and duplicate | Separate retry handling from independent sends. |
| [K05](knowledge/05-commit.md) | dispatch fence | Recheck state at the final local decision. |

The [image](proof/skills.v5) was built with Knolo Box and mounted through MCP. Each quoted search returned one distinct chunk. Knolo CLI 6.2.11 exported, verified and cited five caller-redacted receipts against that exact image on 26 December 2026. Each returned `allow` and `record-and-replay`. See [all results and the first complete example](VERIFICATION.md) or the [machine-readable pin](proof/pin.json).

~~~text
sha256     272fc71aed726f7feff9e2299bfe68b5740a5c14a7847f8ef54e2033bb3a85a7
stateRoot  sha256-2acc202ecab907e30f4dfbabdfb7f207592dce78475b0a4c2dbc47d4c9887d37
~~~

Run `node check-pack.mjs` to compare the checked-in files without downloading dependencies. Run the official verifier as described in [VERIFICATION.md](VERIFICATION.md) for independent replay. The receipt connects a retrieval to this image. The replay tests separately check the policy decisions.

[Input format, sample case and build instructions](GUIDE.md)
