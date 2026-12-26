# K02 | Reply suppression and handoff

In this synthetic policy a reply stops every pending reminder for that contact and campaign sequence. The first distinct reply opens one handoff for that sequence, even if the CRM mirror has not caught up. A second distinct reply still belongs to the same conversation. A duplicate does not create a second handoff.

Another campaign for the same contact is outside the scope of this rule. A later opt-out still suppresses all campaigns. Handoff means a review task. It grants no permission to send a message.
