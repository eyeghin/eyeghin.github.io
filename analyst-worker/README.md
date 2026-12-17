# Analyst service — private release candidate

The local Case Coach runs deterministic ledger calculations, transaction/source lookups and educational guidance in the browser. Optional WebGPU generation is a separate opt-in model download. Hosted generation requires separate explicit consent and an authorized server-side provider. **No hosted endpoint is enabled in this draft.**

## Runtime and privacy
- OPENAI_API_KEY: runtime secret only, never in source, browser configuration, logs or chat.
- HOSTED_ENABLED defaults to false. Private preview requires an authorized runtime secret HOSTED_ACCESS_TOKEN (32+ random characters), never the provider API key. Enter it only in the approved private preview; it is held in chat memory, not browser storage.
- RATE_LIMITER and GLOBAL_RATE_LIMITER: mandatory Cloudflare bindings; failures close the service. The additional shared limiter is per Cloudflare location, not a global billing cap.
- Public launch requires replacement of the shared private token with individual authorization or verified abuse-prevention controls, and provider-side budget limits.
- OPENAI_MODEL: optional configured model override.
- ALLOWED_ORIGIN: exact approved HTTPS origin, in addition to the official origin.
- Hosted requests contain bounded user/assistant messages and optionally caseId + dataset revision. The worker resolves canonical fictional data, excludes reference outcomes and private workpapers, and rejects unknown fields/IDs/stale revisions. No raw case JSON is accepted.
- The frontend defaults to local mode, clears prior messages when attachment/mode changes and aborts active work when closed. Already transmitted requests cannot be recalled.
- The provider request sets store:false. Provider abuse-monitoring or security retention may still apply. CORS is not authentication; before public release review abuse controls, rate limits, budget and provider privacy terms.

## Verification
`node --test the-alert-room/analyst-context.test.cjs analyst-worker/server.test.mjs` from repository root tests real local calculations and server boundaries, with mocked hosted inference. Browser QA exercises opt-in, case isolation and mocked transport/model integration. No mock proves real model quality.

For a private real-provider smoke test, use `node analyst-worker/live-smoke.mjs` with an authorized OPENAI_API_KEY supplied securely through the runtime environment. This makes one potentially billable request using only fictional data. No deployment or public configuration changes are performed. Keep the key out of chat and source. Review output quality beyond this one smoke test before enabling the service.

## Publication gate
Do not deploy or enable the frontend endpoint until provider inference, model quality, authorized runtime, abuse protection, spending limits, origin restrictions and privacy are verified. Set only the approved HTTPS /chat URL in analyst-config.js after separate approval.

## Public launch handoff
The public site intentionally uses the local rule-based Analyst, with no inference request, account, model download or secret. The private worker is an unactivated candidate. In addition to the gates above, configure the exact approved worker origin in the frontend CSP `connect-src` and endpoint config together (never a wildcard); run browser and live provider smoke tests with opt-in and failure recovery. Do not enable until budget and authorization controls are approved. CI mocks are not a live provider verification.
