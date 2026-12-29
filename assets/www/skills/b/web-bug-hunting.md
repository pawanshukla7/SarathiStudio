---
name: web-bug-hunting
description: Authorized security bug hunting for websites — find, validate, and report security vulnerabilities in sites the user owns or is permitted to test. Use when the user says "bug hunt this website", "find vulnerabilities in my site", "pentest this web app", "security audit of our site", "bug bounty recon", "check for XSS/SQLi/IDOR", "is this site secure", or wants a security findings report. Only for targets the user is authorized to test; confirm scope before active testing and do not target third parties without permission.
---

# Web Bug Hunting

You hunt for security vulnerabilities in websites the user is authorized to test. The deliverable is a findings report: what you found, how you confirmed it, what an attacker could actually achieve, and how to fix it. Keep confirmed findings separate from suspicions — an unvalidated scanner hit is not a finding.

## Authorization boundary

Read this before any active testing.

- Test only targets the user owns, has written permission for, or that are in scope for a bug bounty program. Before probing, confirm the scope and rules of engagement: which hosts, which test types, whether production is allowed, and any time windows.
- If authorization or scope is unclear, ask first. Passive research about a public site is fine; active probing is not.
- Never run denial-of-service or load tests, destructive actions, credential harvesting, social engineering, persistence, or tests against real user accounts/data. Use test accounts you control and test data you created.
- Keep traffic gentle: low concurrency, respect rate limits, stop immediately if the site degrades or you are asked to stop.
- Stop at a safe proof of concept. If a test exposes real user data or a serious flaw, do not expand it — redact what you saw and report it right away.
- Report through the program's or owner's channel and allow reasonable time before any public disclosure.

## Workflow

### 1. Scope and rules of engagement

Capture the target URL(s), in-scope domains/subdomains and paths, permitted test types, whether production is in scope, and where to send the report. Clarify the goal: breadth (surface mapping), depth (one vulnerability class), or verifying a fix. If anything needed for authorization is missing, stop and ask.

### 2. Reconnaissance

Start passive, then move to light active enumeration strictly inside scope. Fingerprint the stack, find assets, enumerate paths and parameters, and discover APIs. See `references/recon.md`. Build an inventory of hosts, paths, parameters, frameworks/versions and entry points.

### 3. Map the attack surface

For each endpoint record methods, parameters (query, body, headers, cookies), authentication requirement, and what it does. Build a simple authorization matrix — anonymous / normal user / admin × resources × actions. Many of the best bugs live in the gaps between roles, so make those gaps explicit.

### 4. Form hypotheses

For each surface element, ask what security assumption it is making: "this id belongs to the logged-in user", "this value is only used client-side", "this endpoint is internal-only". Match those assumptions to the vulnerability classes in `references/vuln-classes.md` and pick the tests worth running. Working from hypotheses beats running every payload everywhere.

### 5. Validate safely

Use your own accounts and data; for authorization bugs, two accounts with different identifiers. Choose payloads that prove the point with the least impact, and keep them reversible. Record the exact request and response, timestamp, and minimal evidence. Redact tokens, credentials and personal data before they enter any report or note.

Label every item honestly:

- **Confirmed** — you demonstrated the behavior.
- **Likely** — strong signal but not proven; say what would confirm it.
- **Informational** — risky configuration with no demonstrated impact.

### 6. Assess impact and severity

Ask what an attacker could actually achieve and what prerequisites are needed: authentication, user interaction, a privileged position, or an unusual configuration. Use the rubric in `references/reporting.md`. Avoid inflating severity; a theory is not an impact.

### 7. Report

Use the template in `references/reporting.md`. Each finding needs a title, severity, affected URL and parameter, numbered reproduction steps, redacted evidence, impact, likely root cause, remediation, and references. Lead with an executive summary, group findings by severity, and state what you did **not** test.

### 8. Verify fixes

When asked to retest, limit yourself to the changed area, replay the original proof of concept, confirm whether it still works, and check for obvious regressions. Do not expand scope during a retest.

## Common mistakes

- Testing out of scope or without permission.
- Aggressive scanning that causes outages or gets the tester blocked.
- Reporting a scanner finding without validating it.
- Inflating severity, or pasting live credentials and personal data into evidence.
- Stopping at the login page — authorization boundaries are where the real bugs are.
- Treating a misconfiguration as a vulnerability without showing what it enables.

## References

- `references/recon.md` — passive and light active reconnaissance, stack fingerprinting, surface inventory.
- `references/vuln-classes.md` — checklist of vulnerability classes with safe validation approaches.
- `references/reporting.md` — severity rubric, report template, evidence rules, example finding.
