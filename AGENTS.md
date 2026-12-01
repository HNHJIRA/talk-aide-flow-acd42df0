<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep billing, plan, usage, discount, and admin logic in the business modules and server-owned database functions, isolated from the meeting capture engine; this protects the production-critical real-time pipeline while business rules evolve.

- Route Google Meet audio through the capability-advertised native companion and keep browser screen capture video-only; this prevents accidental tab-audio permission prompts.
- Protect session usage/lifecycle with database RPCs and restricted column grants, and recheck entitlement before issuing credentials or processing answers; browser state is not authoritative.
- Scope personal business queries to the authenticated user even for admins; admin management uses separate authorization.
- Reconcile signed Stripe events from current provider state and commit effects/receipts atomically per environment; this prevents retries and out-of-order deliveries from corrupting billing history.
