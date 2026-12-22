# Contributing

Thank you for your interest in contributing! Every contribution — bug reports, translations, documentation, tests, and code — is welcome.

## Development Setup

```bash
npm install
cp .env.example .env
npm run dev
```

- Frontend (Vite): `http://127.0.0.1:5173`
- API (Hono): `http://127.0.0.1:3001`

## Quality Gates Before Opening a PR

1. Run static type checking: `npm run typecheck`
2. Run the full test suite: `npm test`
3. Verify the production build: `npm run build`
4. Keep changes focused and cohesive; include unit tests for new logic or bug fixes.
5. Follow the architectural and privacy invariants in [AGENTS.md](./AGENTS.md).

## Licensing of Contributions (Inbound = Outbound)

By submitting a Pull Request or contribution to this repository, you agree that your contribution is licensed under the same [MIT License](./LICENSE) that covers the project, and that you have the right to submit it.
