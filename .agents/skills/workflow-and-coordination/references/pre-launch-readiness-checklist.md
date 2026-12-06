# Pre-Launch Commercial Readiness Checklist (APP & WEB)

> **Distilled Sources**:
> - Checklist APP: `https://arqjorgeml1204.github.io/lumiere-guias/app/`
> - Checklist WEB: `https://arqjorgeml1204.github.io/lumiere-guias/web/`
> - Legal Preflight Companion: `.agents/skills/legal-and-compliance-guardrails/references/preflight-checklist.md`

---

## 1. Evidence-First Audit Protocol
Before billing or shipping a production release, execute a read-only audit first (never mutate files in bulk):
1. For every item below, report **`OK` | `FAIL` | `N/A`** with the exact **`file:line`** where it was verified (ask the user if hosting, database, or form provider details are missing).
2. For each `FAIL`, state the concrete user/business risk in one plain, jargon-free sentence.
3. Propose the smallest minimal-diff fix and wait for explicit `Human / Product Owner` (`Captain`) sign-off before editing.

---

## 2. Role Ownership Matrix

| Pillar / Responsibility | Bridge Owner | Canonical Skill |
| :--- | :--- | :--- |
| Secrets, Source Maps, RLS, Anti-Bot, Webhook Auth, Rate Limit, HTTPS | `SecurityGuardrail` (`Security Officer`) | `security-guardrails` |
| SEO Meta/Sitemap, Alt Text, WebP/AVIF, Lazy Load, Lighthouse Mobile | `DesignSystemEnforcer` (`UX & Comms Officer`) | `design-system-and-ui` + `modern-web-guidance` |
| Integrations/Timeouts, Hosting/Deploy, Cache/CDN, 1k Scale, Monitoring, Backups | `ArchitectureLead` (`Chief Engineer`) | `fullstack-architecture` |
| Audit Protocol, Git Release Hygiene, Rollback Readiness | `LeadAIOrchestrator` (`First Officer`) | `workflow-and-coordination` |
| Pre-Implementation Cold Review Risk Check (Vital Logic) | `MetaCriticEvaluator` (`Lower-Deck Evaluator`) | `adversarial-meta-review` |

---

## 3. APP Checklist (10 Items Before Charging / Shipping an App)
1. **No Prod Source Maps or Client Secrets**: Verify `vite.config`/`next.config` disables prod source maps (test `https://<domain>/assets/<bundle>.js.map`), and no secret keys (payment, AI, `service_role`, SMTP) use `VITE_*`, `NEXT_PUBLIC_*`, or `PUBLIC_*`.
2. **Database RLS (Per-User Lock)**: List every DB table, confirm Row Level Security is enabled with explicit policies, and flag in `RED` any table readable/writable with the public `anon` key without login or across users.
3. **Version Control & Clean Rollback**: Verify Git repository status, zero critical uncommitted files, `.env*` and keys in `.gitignore`, zero leaked secrets in Git history, and documented 1-step rollback command (`git revert` / promote prior release).
4. **Resilient External APIs**: Inventory payments, email, WhatsApp, and AI adapters; confirm secret calls run server-side only, define timeouts + graceful error messages, and verify webhook cryptographic signatures.
5. **Hosting, Deploy & HTTPS**: Confirm live hosting target (never leave production claims on localhost), full production env var inventory, and valid HTTPS certificate.
6. **Rate Limiting & Spending Caps (OWASP API4)**: Confirm per-user or per-IP rate limits on AI calls, email/SMS, signup, and login endpoints, plus hard monthly spending caps in every paid API dashboard.
7. **Targeted Caching & Private Exclusion**: Identify the 3 slowest pages/queries, define TTL cache durations, and guarantee private per-user responses use `Cache-Control: private, no-store`.
8. **1,000-Concurrent-User Scalability**: Trace first bottlenecks under 1,000 concurrent users (DB connections, real free-tier quotas, slow functions, oversized payloads) and rank remediation steps.
9. **Error Monitoring**: Replace passive discovery ("when a customer complains") with active hosting error logs, Sentry, or structured webhook error alerts.
10. **Backups & Restore Drill**: Confirm automated backup schedule and retention on the active plan, document manual dump command (e.g. `supabase db dump`), and execute at least one test restore (*an untested backup is unverified*).

---

## 4. WEB Checklist (10 Items Before Charging / Shipping a Website)
1. **Technical SEO & Zero Browser Secrets**: Verify each page has unique `<title>` and `<meta name="description">`, one `<h1>`, image `alt` attributes, `sitemap.xml` (submitted in Google Search Console), and `robots.txt`; ensure zero secret keys under `VITE_*`, `NEXT_PUBLIC_*`, or `PUBLIC_*`.
2. **Forms with Anti-Bot & Server Validation**: Inventory every form; verify bot filter (Cloudflare Turnstile, reCAPTCHA, or honeypot), mandatory server-side validation, and confirmed delivery destination.
3. **Version Control & Clean Rollback**: Confirm Git clean tree, `.env*`/keys in `.gitignore`, zero secrets in commit history, and documented fast rollback path.
4. **Working End-to-End Integrations**: Verify forms -> email, WhatsApp links, payments, maps, and analytics via live smoke checks; keep secret-using calls server-side with accessible visitor error fallbacks.
5. **Hosting, Domain & HTTPS**: Confirm production host, custom domain DNS binding, HTTPS across all assets, mandatory `http://` -> `https://` redirect, and zero mixed content (avoids Chrome "Not Secure" warnings).
6. **Rate Limiting & Spending Caps (OWASP API4)**: Enforce per-IP/per-minute limits on form mailers, AI chat widgets, and registrations, plus billing caps in mail/API dashboards.
7. **Lightweight Images & Static Cache**: Convert heavy images to right-sized `WebP`/`AVIF`, set `loading="lazy"` below the fold, verify static cache headers, and compare before/after scores with **Lighthouse Mobile**.
8. **CDN Static / Private Split**: Serve static assets from a CDN while explicitly excluding forms and user-specific pages from shared caching.
9. **Uptime & Outage Monitoring**: Connect an external uptime monitor polling every few minutes with email/webhook downtime alerts, and document where hosting error logs live.
10. **Full Backups & Test Restore**: Inventory Git code, DB/CMS, uploaded media, and environment variables; verify automated backup coverage and run at least one test restore on staging.
