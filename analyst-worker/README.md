# Analyst service — private release candidate

The local Case Coach runs deterministic ledger calculations, transaction/source lookups and educational guidance in the browser. Optional WebGPU generation is a separate opt-in model download. Hosted generation requires separate explicit consent and an authorized server-side provider. **No hosted endpoint is enabled in this draft.**

## Runtime and privacy
- OPENAI_API_KEY: runtime secret only, never in source, browser configuration, logs or chat.
- RATE_LIMITER: mandatory Cloudflare binding; failures close the service.
- OPENAI_MODEL: optional configured model override.
- ALLOWED_ORIGIN: exact approved HTTPS origin, in addition to the official origin.
- Hosted requests contain bounded user/assistant messages and optionally caseId + dataset revision. The worker resolves canonical fictional data, excludes reference outcomes and private workpapers, and rejects unknown fields/IDs/stale revisions. No raw case JSON is accepted.
- The frontend defaults to local mode, clears prior messages when attachment/mode changes and aborts active work when closed. Already transmitted requests cannot be recalled.
- The provider request sets store:false. Provider abuse-monitoring or security retention may still apply. CORS is not authentication; before public release review abuse controls, rate limits, budget and provider privacy terms.

## Verification
`node --test the-alert-room/analyst-context.test.cjs analyst-worker/server.test.mjs` from repository root tests real local calculations and server boundaries, with mocked hosted inference. Browser QA exercises opt-in, case isolation and mocked transport/model integration. No mock proves real model quality.

For a private real-provider smoke test, use `node analyst-worker/live-smoke.mjs` with an authorized OPENAI_API_KEY supplied securely through the runtime environment. This makes one potentially billable request using only fictional data. No deployment or public configuration changes are performed. Keep the key out of chat and source. Review output quality beyond this one smoke test before enabling the service.

## Publication gate
Do not deploy or enable the frontend endpoint until provider inference, model quality, authorized runtime, abuse protection, spending limits, origin restrictions and privacy are verified. Set only the public HTTPS /chat URL in analyst-config.js after separate approval.
