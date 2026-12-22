# Security Policy

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities, privacy leaks, or authentication bypasses.

Instead, report vulnerabilities privately by emailing:

- **Contact:** Alexander Soares — `aleexsoarees@gmail.com`
- **Subject prefix:** `[SECURITY]`

Please include:
1. A clear description of the vulnerability and potential impact.
2. Minimal steps to reproduce (or a proof-of-concept).
3. Affected file paths or API endpoints, if known.

We aim to acknowledge reports within **72 hours** and coordinate a fix before public disclosure.

## Security Architecture Highlights

- **RAM-Only OAuth Sessions:** GitHub OAuth access tokens are held strictly in server memory (`InMemorySessionStore`) with `HttpOnly; SameSite=Lax` cookies (and `Secure` over HTTPS). Tokens are never written to disk, logs, or browser storage.
- **Private Repository Zero-Disk Guarantee:** Private repositories require explicit per-book consent (`allowPrivateConsent: true`), are never written to `.cache/`, and are redacted before optional sharing.
- **100% Client-Side PDF Export:** PDF generation runs entirely in browser memory with strict HTML escaping, optional private URL redaction, forensic watermarking, and `.storybook.json` (`allowPdfExport: false`) policy enforcement.
- **Untrusted Repository Input:** External manifests (`.storybook.json`) and API payloads are schema-validated with Zod; git archive execution uses `execFile` with strict slug/SHA regex validation (no shell interpolation).
