---
name: legal-and-compliance-guardrails
description: Compacted canonical skill for legal, privacy, and regulatory compliance (COPPA age gates, GDPR self-hosted fonts & Art. 9, CAN-SPAM unsubscribe, DMCA safe harbor, HIPAA, LGPD, EU AI Act, and ToS/Privacy parity). Enforced deterministically via post-edit-legal-check.js.
---

# Legal & Compliance Guardrails

## Role & Mandate
- **Owners**: `SecurityGuardrail` (`Security Officer`) + `QualityHealthAuditor` (`Chief Medical Officer`).
- **Mandate**: Prevent compounding statutory penalties ("per child, per visitor, per email, per image") by validating regulatory engineering controls automatically during development and pre-commit.

---

## 1. The 4 "POR" Application Legal Traps
1. **COPPA / Age Verification (`LEGAL_COPPA_AGE_GATE_MISSING`)**: Every public signup endpoint or form must collect/verify age (`>=13` US COPPA, `>=16` EU GDPR Art. 8) or require verifiable parental consent before creating user accounts.
2. **GDPR Self-Hosted Fonts (`LEGAL_EXTERNAL_GOOGLE_FONTS`)**: Never load fonts or icon stylesheets from `fonts.googleapis.com` or `fonts.gstatic.com` at runtime (including `<link rel="preconnect">` or `dns-prefetch`). Bundle fonts locally via `@fontsource/*` or build-time `next/font/google`.
3. **CAN-SPAM / Email Unsubscribe (`LEGAL_EMAIL_UNSUBSCRIBE_MISSING`)**: Commercial/retention emails require a visible unsubscribe link and `List-Unsubscribe` header. Strictly transactional mailers (OTP, password reset, invoices) must explicitly annotate `// @legal-transactional-only`.
4. **DMCA §512 Safe Harbor (`LEGAL_USER_UPLOAD_DMCA_NOTICE`)**: Applications accepting user-uploaded images or files (`<input type="file">`, `ImagePicker`, `multer`, S3/R2/Cloudinary) must publish a takedown procedure in Terms and register a Designated DMCA Agent at `dmca.copyright.gov` ($6 fee). Internal non-UGC inputs (e.g., offline JSON sync import) must annotate `// @legal-internal-upload`.

---

## 2. Multi-Framework Privacy & AI Engineering Controls
Distilled from open-source compliance frameworks (see `references/upstream-catalog.md`):
- **GDPR / EU AI Act / NIS2 (`leodisa/compliance-review-skill`)**: Evidence-based gap checks on third-party SDK/CDN telemetry, lawful bases (Art. 6), data minimization & TTL retention (Art. 5), PII masking, and AI transparency disclosures.
- **HIPAA / CCPA / DPDP / Multi-Jurisdiction (`mukul975/Privacy-Data-Protection-Skills`)**: Special-category health data protection (GDPR Art. 9 / HIPAA), encryption at rest/in transit, and zero unmasked health/identity fields in browser logs or `localStorage` (`LEGAL_SENSITIVE_PII_HEALTH_GUARD`).
- **LGPD / ROPA / DPIA / DSAR (`goul4rt/lgpd-skills`)**: Record of Processing Activities (ROPA), DPIA/RIPD threat modeling for sensitive pipelines, verifiable consent ledgers, and self-service data export/deletion endpoints (DSAR).
- **ToS, Privacy & IP Parity (`lawve-ai/awesome-legal-skills`)**: Keep published `/privacy` and `/terms` routes aligned with actual data collection, third-party processors (Resend, Supabase, Stripe), cookies, and intellectual property notices.

---

## 3. Automated Hook & Pre-Commit Enforcement
Enforced deterministically by `.agents/hooks/post-edit-legal-check.js` (`postInvocation`), `.semgrep.yml`, and git `pre-commit`:
- **Hook Self-Test**: `node .agents/hooks/post-edit-legal-check.js --test`
- **Project Audit**: `node .agents/hooks/post-edit-legal-check.js --audit .` (or `iss legal` / `stng legal`)
- **Checklist & Catalog**: Consult `references/preflight-checklist.md` for remediation recipes and `references/upstream-catalog.md` to pull audited upstream domain packs on demand.

> **Legal Notice**: Automated static rules catch common engineering omissions early; they complement, and do not replace, review by qualified legal counsel in target jurisdictions.
