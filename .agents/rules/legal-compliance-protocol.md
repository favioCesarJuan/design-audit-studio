# Legal & Compliance Protocol

1. **COPPA & Age Verification (`LEGAL_COPPA_AGE_GATE_MISSING`)**: User registration endpoints and signup forms must verify minimum age (`>=13` under COPPA, `>=16` under GDPR Art. 8, or verifiable parental consent) before storing personal data.
2. **GDPR Self-Hosted Assets (`LEGAL_EXTERNAL_GOOGLE_FONTS`)**: Never load `fonts.googleapis.com` or `fonts.gstatic.com` at runtime (including `<link rel="preconnect">` or `dns-prefetch`). Self-host fonts via `@fontsource/*` or `next/font/google`.
3. **CAN-SPAM & Email Unsubscribe (`LEGAL_EMAIL_UNSUBSCRIBE_MISSING`)**: Marketing, newsletter, and retention emails must include a one-click unsubscribe link and `List-Unsubscribe` header. Strictly transactional adapters (password reset, OTP, receipts) must document `// @legal-transactional-only`.
4. **DMCA Safe Harbor (`LEGAL_USER_UPLOAD_DMCA_NOTICE`)**: Any application allowing user-generated uploads (`type="file"`, `ImagePicker`, `multer`, S3/Cloudinary) must publish a takedown notice process in Terms and register a Designated Agent at `dmca.copyright.gov` ($6). Mark strictly internal non-UGC file inputs with `// @legal-internal-upload`.
5. **HIPAA / GDPR Art. 9 / LGPD Sensitive Data (`LEGAL_SENSITIVE_PII_HEALTH_GUARD`)**: Never emit unmasked patient, diagnosis, national ID (`dni`, `ssn`), passport, or birth date fields to `console.log` or unencrypted `localStorage`.
6. **Enforcement**: Automated via `.agents/hooks/post-edit-legal-check.js`, git `pre-commit`, `.semgrep.yml`, and `iss doctor` / `stng legal`.
