# Curated Open-Source Legal & Compliance Skill Catalog

These upstream `SKILL.md` / `agentskills.io` repositories complement `legal-and-compliance-guardrails` when a project needs deep domain audits (e.g., healthcare HIPAA, Brazilian LGPD, EU AI Act, or contract review):

| Repository | License | Primary Coverage |
| :--- | :--- | :--- |
| `https://github.com/leodisa/compliance-review-skill` | Open Source | Evidence-based repository gap analysis for **EU AI Act**, **GDPR**, and **NIS2** |
| `https://github.com/mukul975/Privacy-Data-Protection-Skills` | Apache-2.0 | 282+ structured privacy workflows covering **GDPR**, **CCPA**, **HIPAA**, **LGPD**, **EU AI Act**, and **DPDP** |
| `https://github.com/goul4rt/lgpd-skills` | MIT | `lgpd-audit` orchestrator for **LGPD** data mapping, **ROPA**, **DPIA/RIPD**, consent ledgers, and **DSAR** endpoints |
| `https://github.com/lawve-ai/awesome-legal-skills` | Community / MIT-Apache | Curated catalog for **Terms of Service**, **Privacy Policies**, IP parity, and AI governance |
| `https://github.com/mjmirza/app-store-compliance` | OpenRoots ORA-2.3 (free <= USD 20M rev; keep external, do not vendor into MIT repos) | **Apple App Store** & **Google Play** pre-submission guard, 120+ rejection patterns, PrivacyInfo.xcprivacy, and 2026 deadlines (mobile-only via `--install-playbook`) |

## Security-Gated Installation & Compaction
Always quarantine and scan any external skill before integrating into `.agents/skills/`:

```bash
# 1. STNG security-gated installer (runs skill-security-scanner.js + optional SkillSpector)
bash scripts/install-skill.sh https://github.com/leodisa/compliance-review-skill

# 2. Manual integrity scan of any downloaded skill directory
node .agents/hooks/skill-security-scanner.js ./.agents/skills/<skill-name>

# 3. Compact overlapping legal sub-skills in ISS-Enterprise
node ./bin/iss.js skills compact .
```
