# K05 | Dispatch fence

Recheck the local suppression state immediately before committing each reminder, even if an earlier scheduler reserved the job. Use one serialized decision boundary for the local stop record and the unique outbound key. An earlier queue reservation never overrides a later local reply or opt-out.

The replay assumes a trusted, ordered ingest log, a previously permitted campaign, and a single consent epoch. It models the local decision only. A production worker still needs a durable outbox and reconciliation for ambiguous provider results. A crash after provider acceptance can otherwise cause duplicates. No example sends, stores or requests a real message.
