# Guide: Notifications

Target: `docs/business/07-notifications.md`

## Purpose
Explain which actions trigger messages and who receives them. Developers, testers, and support staff use this page.

## When to make it
When the code has this feature.

## Sections
- Channels: list message channels found in code.
- Trigger map: link each trigger to its message and recipient.
- Message data: list fields and templates by code name.
- Gaps: record unverified delivery or retry behavior.

## Table format
Use one row for each trigger and delivery path:
| ID | Trigger | Producer (file:line) | Message / template | Recipient rule | Channel / handler (file:line) | Retry / result | Confidence |
|---|---|---|---|---|---|---|---|
| N-001 | `OrderApproved` | `OrderHandler` (`Order.cs, line 12`) | `OrderReady` | Order Customer | Email / `MailHandler` (`Mail.cs, line 20`) | Three attempts | High |

## Find it in the code
- Read `docs/coverage.json` for the source list.
- Find message templates and channel configuration.
- Find trigger events and notification producers.
- Find recipient selection rules and address lookups.
- Find queue handlers, retries, and delivery result checks.
- Trace message producers and consumers in the code graph.

## Done when
- Every notification path names its trigger, message, recipient, channel, and result.
- Every producer and delivery handler has file and line evidence.
- Every template and recipient rule maps to its code definition.
- Unknown delivery or retry behavior has a stated evidence gap.
- Every coverage.json item this doc owns has its `doc` field set to an anchor in this doc.

## How to read this page
Start with this short section. Explain how readers can follow a trigger to its recipient and delivery result.

## Diagrams
Use a sequence diagram. Nodes are real triggers, handlers, templates, and channels.

## Evidence
- [confirmed] with commit: Check message creation, recipient rules, and delivery code.
- [unverified]: mark anything the code cannot prove.
- Use stable ids: E01 for triggers and N01 for notifications.
- Link detailed facts to their owning document.

## Example line
N01: `OrderApproved` queues the `OrderReady` message for Customer.

## Checks
Run `check-docs`, `check-claims`, and `test-mermaid`.
Keep this page at or below 300 lines.

## For non-developers
Add a short plain-language summary of the purpose, main steps, and limits.
