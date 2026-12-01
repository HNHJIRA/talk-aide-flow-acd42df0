# InterviewCopilot SaaS roadmap

- [x] Audit existing auth, meeting architecture, usage, roles, and payment status.
- [x] Add business database schema, server-side limits, and strict RLS.
- [x] Add dynamic public pricing and plan administration.
- [x] Enable and connect Stripe Checkout, webhooks, customer portal, and plan changes (UK seller; Pro $2 monthly / $12 yearly).
- [x] Add server-validated discount codes and redemption tracking; SAVE20 is active.
- [x] Enforce the one-hour real demo and server-side usage accounting.
- [x] Add provider-neutral rewarded-ad architecture with no fake rewards.
- [x] Upgrade dashboard, billing, account, navigation, and UX states.
- [x] Add protected admin overview, users, sessions, plans, discounts, ads, and analytics.
- [x] Refresh landing/pricing presentation without changing the meeting engine.
- [x] Run 21 rule/interpreter tests, full typecheck, signed-out/signed-in permission checks, and real microphone demo accounting.
- [ ] Complete a submitted sandbox card payment and verify its webhook records (two automated attempts stopped before submission).
- [ ] Claim and verify the Stripe account before accepting live payments (user action).
- [ ] Connect a real rewarded-ad provider and verified webhook secret before enabling rewards (provider required).

## Final QA (2026-12-01)
- [x] Run SaaS browser, entitlement, pricing, admin, and isolation checks; report failures without rewriting meeting code.
- [x] Audit Google Meet Companion-only and separate video-only screen sharing requirements.
- [x] Run all existing tests and inspect available production/typecheck signals (21 tests passed; automatic build OK; full typecheck/production-mode build unverified).
- [x] Deliver final QA report with honest manual/external requirements and exact URLs.
- [ ] Correct Google Meet tab-audio routing and missing video-only sharing; blocked by this QA request's prohibition on meeting changes.
- [ ] Correct subscription lookup isolation, admin-owned billing queries, and entitlement bypasses; findings only in this QA pass.
- [ ] Verify email/password signup and confirmation with a real inbox; external confirmation required.
- [ ] Verify cancellation/payment-failure lifecycle and historical subscriptions with genuine Stripe test events; submitted payment required first.
- [ ] Obtain fresh full typecheck and production-build results through the platform verification process.
