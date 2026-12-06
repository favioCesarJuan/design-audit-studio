# Legal & Regulatory Preflight Checklist

## 1. GDPR Self-Hosted Fonts (`LEGAL_EXTERNAL_GOOGLE_FONTS`)
- **Risk**: Loading stylesheets or fonts from `fonts.googleapis.com` / `fonts.gstatic.com` transmits visitor IP addresses to third-party servers without prior consent (Munich Regional Court precedent: €100 per visitor).
- **Fix (Next.js)**: Use `next/font/google` (self-hosted at build time) and remove `<link href="https://fonts.googleapis.com/...">`, `<link rel="preconnect">`, and `@import url(...)`.
- **Fix (Astro / Vite / Static HTML)**: Install `@fontsource/<font>` or download `.woff2` files into `public/fonts/` with `@font-face` rules.

## 2. COPPA / GDPR Art. 8 Age Gate (`LEGAL_COPPA_AGE_GATE_MISSING`)
- **Risk**: Collecting personal data during signup without verifying age risks COPPA liability ($50,000+ per child under 13) and GDPR Art. 8 violations (under 16 in EU).
- **Fix**: Collect `birthDate` / `dateOfBirth` or a verified minimum-age declaration (`minAge`) during account registration, reject or require verifiable parental consent below threshold, and validate server-side.

## 3. CAN-SPAM / Email Unsubscribe (`LEGAL_EMAIL_UNSUBSCRIBE_MISSING`)
- **Risk**: Promotional or re-engagement emails without an opt-out mechanism carry statutory penalties per email.
- **Fix**: Add `headers: { 'List-Unsubscribe': '<https://domain/unsubscribe?token=...>' }` plus a visible footer unsubscribe link. If an adapter sends strictly transactional emails (OTP, password reset, receipts), add `// @legal-transactional-only`.

## 4. DMCA §512 Safe Harbor (`LEGAL_USER_UPLOAD_DMCA_NOTICE`)
- **Risk**: Hosting user-uploaded images or files without a designated copyright takedown process removes Safe Harbor protection.
- **Fix**:
  1. Publish a DMCA / Intellectual Property takedown clause and dedicated email in `/terms`.
  2. Register a Designated DMCA Agent at `dmca.copyright.gov` ($6 one-time fee).
  3. For internal non-UGC uploads (e.g., offline JSON sync import), mark `// @legal-internal-upload`.

## 5. HIPAA / GDPR Art. 9 / LGPD Sensitive Data (`LEGAL_SENSITIVE_PII_HEALTH_GUARD`)
- **Risk**: Health diagnostics, national IDs (`dni`, `ssn`), passports, and birth dates require explicit encryption, minimization, and audit controls.
- **Fix**: Never emit patient/identity payloads to `console.log` or unencrypted browser `localStorage`; encrypt offline stores at rest and publish Privacy Policy + Terms (`/privacy`, `/terms`).
