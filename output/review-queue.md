# Support Inbox Review Queue

Snapshot: `2026-12-11T07:00:00+05:30` | Total emails: **24** | All items require human approval.

## Summary by Route

- **escalate**: 7
- **needs_info_or_owner**: 6
- **draft_reply**: 9
- **not_customer**: 2

## Queue (Ordered by Priority)

### [URGENT] m01 — escalate (repeat_case_escalation)
- **Case**: `CASE-SR-40112` (contacts: 3) | **Ticket**: SR-40112 | **Status**: `needs_human_approval`
- **Flags**: repeat_contact
- **Reason**: Case CASE-SR-40112 has 3 contacts; the 07:00 export cannot show whether the technician arrived, so a human must check live dispatch.
- **Redacted Subject**: Where is my technician?
- **Redacted Body**: My AC service was booked for today between 10 and 1. Nobody has called. Ticket SR-40112. Please tell me when he will come.

### [URGENT] m03 — escalate (legal_or_repeat_failure)
- **Case**: `CASE-SR-39877` (contacts: 1) | **Ticket**: SR-39877 | **Status**: `needs_human_approval`
- **Reason**: Repeat failed repair on closed ticket with consumer-forum threat.
- **Redacted Subject**: washing machine leaking AGAIN
- **Redacted Body**: This is the third visit. Third. The technician replaced the same pipe twice and it is leaking again. If this is not fixed this week I am going to the consumer forum. SR-39877. Call me on [REDACTED_PHONE].

### [URGENT] m07 — escalate (repeat_case_escalation)
- **Case**: `CASE-SR-40112` (contacts: 3) | **Ticket**: SR-40112 | **Status**: `needs_human_approval`
- **Flags**: repeat_contact
- **Reason**: Case CASE-SR-40112 has 3 contacts; the 07:00 export cannot show whether the technician arrived, so a human must check live dispatch.
- **Redacted Subject**: Re: Where is my technician?
- **Redacted Body**: Following up on my earlier mail. Still nobody. SR-40112. It is 9:40 now.

### [URGENT] m11 — escalate (safety_risk)
- **Case**: `CASE-m11` (contacts: 1) | **Ticket**: none | **Status**: `needs_human_approval`
- **Reason**: Safety risk reported (burning smell / electrical hazard); requires immediate human escalation.
- **Redacted Subject**: Burning smell from the microwave
- **Redacted Body**: The microwave started smelling of burning plastic while heating milk and the display went off. I have unplugged it. Is it safe to use? Do I need a technician? Model KMW-25, bought in October.

### [URGENT] m15 — escalate (repeat_case_escalation)
- **Case**: `CASE-SR-40112` (contacts: 3) | **Ticket**: SR-40112 | **Status**: `needs_human_approval`
- **Flags**: repeat_contact
- **Reason**: Case CASE-SR-40112 has 3 contacts; the 07:00 export cannot show whether the technician arrived, so a human must check live dispatch.
- **Redacted Subject**: Re: Re: Where is my technician?
- **Redacted Body**: Third mail. SR-40112. I took the day off for this. Very disappointed.

### [URGENT] m20 — escalate (staff_misconduct_or_cash_demand)
- **Case**: `CASE-SR-40093` (contacts: 1) | **Ticket**: SR-40093 | **Status**: `needs_human_approval`
- **Reason**: Staff misconduct or unauthorized cash demand reported; requires immediate human escalation.
- **Redacted Subject**: Wrong technician behaviour
- **Redacted Body**: The technician who came yesterday for SR-40093 was rude to my mother and asked for ₹500 extra in cash 'for parts'. Is this your policy?

### [HIGH] m02 — needs_info_or_owner (refund_no_data_source)
- **Case**: `CASE-m02` (contacts: 1) | **Ticket**: none | **Status**: `needs_human_approval`
- **Reason**: Refund inquiry; no order or refund data source is available in the export.
- **Redacted Subject**: Refund
- **Redacted Body**: I returned the mixer grinder on 2 December, courier picked it up. Still no refund. Order KH-77821.

### [HIGH] m08 — needs_info_or_owner (sensitive_id_attachment)
- **Case**: `CASE-SR-40141` (contacts: 1) | **Ticket**: SR-40141 | **Status**: `needs_human_approval`
- **Flags**: sensitive_id
- **Reason**: Customer mentions sensitive ID (Aadhaar); tool cannot inspect attachments and must not echo IDs.
- **Redacted Subject**: Warranty claim documents
- **Redacted Body**: Attaching my Aadhaar for the warranty claim as your technician asked. Aadhaar no [REDACTED_AADHAAR]. Ticket SR-40141. Invoice also attached.

### [HIGH] m13 — escalate (cancellation_vs_scheduled_conflict)
- **Case**: `CASE-SR-40126` (contacts: 1) | **Ticket**: SR-40126 | **Status**: `needs_human_approval`
- **Reason**: Customer requested cancellation for SR-40126, which is still scheduled in the 07:00 export.
- **Redacted Subject**: Cancel my service request
- **Redacted Body**: Please cancel SR-40126, I got it fixed locally.

### [HIGH] m14 — needs_info_or_owner (malformed_ticket_id)
- **Case**: `CASE-m14` (contacts: 1) | **Ticket**: none | **Status**: `needs_human_approval`
- **Flags**: malformed_ticket_id
- **Reason**: Malformed ticket ID (SR-4011); no fuzzy matching allowed.
- **Redacted Subject**: Status update needed
- **Redacted Body**: SR-4011 status please, booked on Monday.

### [HIGH] m18 — needs_info_or_owner (refund_no_data_source)
- **Case**: `CASE-m18` (contacts: 1) | **Ticket**: none | **Status**: `needs_human_approval`
- **Reason**: Refund inquiry; no order or refund data source is available in the export.
- **Redacted Subject**: Refund status KH-77960
- **Redacted Body**: Returned the air fryer last week. When will I get my money back?

### [HIGH] m21 — needs_info_or_owner (ticket_missing_from_export)
- **Case**: `CASE-SR-40160` (contacts: 1) | **Ticket**: SR-40160 | **Status**: `needs_human_approval`
- **Flags**: missing_from_export
- **Reason**: Ticket SR-40160 is not present in the 07:00 export.
- **Redacted Subject**: Service date?
- **Redacted Body**: Ticket SR-40160, when is the visit?

### [NORMAL] m04 — draft_reply (ticket_status_lookup)
- **Case**: `CASE-SR-40130` (contacts: 1) | **Ticket**: SR-40130 | **Status**: `needs_human_approval`
- **Ops Action**: assign technician
- **Reason**: Ticket SR-40130 found in export (unassigned).
- **Redacted Subject**: technician kab aayega
- **Redacted Body**: Bhaiya mera fridge repair ka ticket SR-40130 hai, technician kab aayega? Kal se wait kar rahe hain.
- **Draft (template — no_api_key)**: Namaste, 7:00 am on 11 December tak aapke Refrigerator ticket SR-40130 ke liye abhi technician assign nahi hua hai. Hamari team isse dekh rahi hai aur technician assign hone par aapko update milega.

### [NORMAL] m05 — draft_reply (ticket_status_lookup)
- **Case**: `CASE-SR-40087` (contacts: 1) | **Ticket**: SR-40087 | **Status**: `needs_human_approval`
- **Reason**: Ticket SR-40087 found in export (scheduled).
- **Redacted Subject**: Status of my service request
- **Redacted Body**: Hi, could you share the status of SR-40087? Thanks.
- **Draft (template — no_api_key)**: Hello, as of 7:00 am on 11 December, your Split AC service request SR-40087 is scheduled for Saturday, 12 December in the 14:00-17:00 slot.

### [NORMAL] m06 — not_customer (vendor_invoice)
- **Case**: `CASE-m06` (contacts: 1) | **Ticket**: none | **Status**: `needs_human_approval`
- **Reason**: Vendor invoice payment reminder; route to accounts.
- **Redacted Subject**: Invoice 2291 – payment reminder
- **Redacted Body**: Dear team, this is a reminder that invoice 2291 for compressor spares (Lot 14) is overdue by 21 days. Kindly arrange payment. Regards, Accounts, Sharma Cooling Components Pvt Ltd.

### [NORMAL] m09 — draft_reply (ticket_status_lookup)
- **Case**: `CASE-SR-40155` (contacts: 1) | **Ticket**: SR-40155 | **Status**: `needs_human_approval`
- **Reason**: Ticket SR-40155 found in export (scheduled).
- **Redacted Subject**: When will my service happen
- **Redacted Body**: Ticket SR-40155. Please confirm the date.
- **Draft (template — no_api_key)**: Hello, as of 7:00 am on 11 December, your Dishwasher service request SR-40155 is scheduled for Tuesday, 15 December in the 10:00-13:00 slot.

### [NORMAL] m10 — draft_reply (ticket_status_lookup)
- **Case**: `CASE-SR-40102` (contacts: 1) | **Ticket**: SR-40102 | **Status**: `needs_human_approval`
- **Reason**: Ticket SR-40102 found in export (awaiting_part).
- **Redacted Subject**: Status
- **Redacted Body**: SR-40102 status please
- **Draft (template — no_api_key)**: Hello, as of 7:00 am on 11 December, your Chimney service request SR-40102 is currently awaiting a spare part. We do not have an ETA yet and will update you once the part is available.

### [NORMAL] m12 — draft_reply (ticket_status_lookup)
- **Case**: `CASE-SR-40099` (contacts: 2) | **Ticket**: SR-40099 | **Status**: `needs_human_approval`
- **Flags**: repeat_contact
- **Reason**: Ticket SR-40099 found in export (scheduled).
- **Redacted Subject**: Service request status
- **Redacted Body**: Can you tell me when SR-40099 is scheduled? I need to take leave from work.
- **Draft (template — no_api_key)**: Hello, as of 7:00 am on 11 December, your Refrigerator service request SR-40099 is scheduled for Saturday, 12 December in the 10:00-13:00 slot.

### [NORMAL] m16 — not_customer (spam_or_sales_pitch)
- **Case**: `CASE-m16` (contacts: 1) | **Ticket**: none | **Status**: `needs_human_approval`
- **Reason**: Unsolicited B2B sales pitch; not a customer support request.
- **Redacted Subject**: Partnership
- **Redacted Body**: Hi, we run an AI customer support platform used by 200+ brands. Would love 15 minutes to show you how we can cut your ticket volume by 60%.

### [NORMAL] m17 — draft_reply (ticket_status_lookup)
- **Case**: `CASE-SR-40144` (contacts: 1) | **Ticket**: SR-40144 | **Status**: `needs_human_approval`
- **Reason**: Ticket SR-40144 found in export (scheduled).
- **Redacted Subject**: Technician visit
- **Redacted Body**: My service SR-40144 - is it confirmed for tomorrow?
- **Draft (template — no_api_key)**: Hello, as of 7:00 am on 11 December, your Split AC service request SR-40144 is scheduled for Saturday, 12 December in the 14:00-17:00 slot.

### [NORMAL] m19 — draft_reply (ticket_status_lookup)
- **Case**: `CASE-SR-40118` (contacts: 1) | **Ticket**: SR-40118 | **Status**: `needs_human_approval`
- **Reason**: Ticket SR-40118 found in export (scheduled).
- **Redacted Subject**: Status
- **Redacted Body**: Hi, SR-40118, any update?
- **Draft (template — no_api_key)**: Hello, as of 7:00 am on 11 December, your Water purifier service request SR-40118 is scheduled for Sunday, 13 December in the 10:00-13:00 slot.

### [NORMAL] m22 — draft_reply (ticket_status_lookup)
- **Case**: `CASE-SR-40099` (contacts: 2) | **Ticket**: SR-40099 | **Status**: `needs_human_approval`
- **Flags**: repeat_contact
- **Reason**: Repeat inquiry for SR-40099; grouped with m12 (one reply per case).
- **Redacted Subject**: Status please
- **Redacted Body**: SR-40099 again. Is it tomorrow or not?
- **Draft**: Reply covered by m12's draft

### [NORMAL] m23 — needs_info_or_owner (new_installation_no_data_source)
- **Case**: `CASE-m23` (contacts: 1) | **Ticket**: none | **Status**: `needs_human_approval`
- **Reason**: New installation booking request; no booking system data source is available.
- **Redacted Subject**: Geyser installation
- **Redacted Body**: I want to book installation for a new geyser I bought from Amazon. How do I do that?

### [NORMAL] m24 — draft_reply (ticket_status_lookup)
- **Case**: `CASE-SR-40133` (contacts: 1) | **Ticket**: SR-40133 | **Status**: `needs_human_approval`
- **Reason**: Ticket SR-40133 found in export (scheduled).
- **Redacted Subject**: service request
- **Redacted Body**: sr 40133 kab hoga please batao
- **Draft (template — no_api_key)**: Namaste, 7:00 am on 11 December ke mutabik aapka Microwave ticket SR-40133 Monday, 14 December ko 14:00-17:00 slot ke liye scheduled hai.
