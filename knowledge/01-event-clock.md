# K01 | Arrival order and delayed evidence

A customer can reply before a reminder leaves and the notification can arrive after it. Reconstruct two timelines. One uses the immutable local sequence assigned on durable ingest. The other places each fact in its inclusive occurrence interval on the same clock as the send, allowing for clock uncertainty. Keep both views. A late report changes the retrospective finding without rewriting the action the worker took.

For a send at tick t, a stop was definitely effective by dispatch if the upper bound is at most t. An interval that starts at or before t and ends later can support either ordering. A suppression wins an exact tie in the retrospective audit. The worker still processes simultaneous arrivals in durable log order. If the effective ordering is ambiguous, review the original timing evidence. Do not label a possible violation as confirmed.

This exercise examines the final local dispatch decision. An accepted provider request cannot be unsent by the replay.
