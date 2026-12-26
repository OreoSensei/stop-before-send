# K04 | Receipt and duplicate handling

Delivery and read receipts are transport facts. Neither is a reply, neither opens a handoff and neither releases a suppression. A delayed CRM acknowledgement is informational too.

Deduplicate incoming evidence by tenant and event ID. Accept identical retry payloads once. Reject conflicting payloads under the same ID instead of silently picking a winner. Protect outgoing reminders with an independent key made of tenant, contact, campaign and step. A repeated dispatch request for a completed step cannot authorize a second dispatch.
