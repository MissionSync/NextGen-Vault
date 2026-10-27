# NextGen Vault

**Your secure legacy vault.** A private vault for important files, documents, passwords, and memories, passed on to trusted beneficiaries. White-labeled for firms.

Website: [nextgen-vault.com](https://nextgen-vault.com)

> Proprietary software of Poietes LLC. This repository is private. See [LICENSE](LICENSE).

## Features

- Encrypted file storage for documents, photos, and videos
- Beneficiaries with per-file permissions and email invitations
- Legacy transfer with configurable activation
- Memories: an encrypted store for important logins
- Activity history and storage usage
- Responsive, dark-mode UI

## Development (team only)

Requires Node.js 20.9 or newer (Next.js 16; CI uses Node.js 22) and access to the team's environment values (ask the owner; never commit them). Run commands from the repository root. The app is not in a `web/` subdirectory.

```bash
npm install
cp env.example .env.local   # fill in values from the team's secret store
npm run dev                 # http://localhost:3000
npm run lint && npm run typecheck && npm test
```

Database setup, storage configuration, email (SMTP), and deployment steps are in the internal setup guide (`docs/SETUP.md`, private).

## Security

Report vulnerabilities privately to support@nextgen-vault.com. Please don't open public issues for security reports.

## License

Copyright (c) 2026 Poietes LLC. All rights reserved.
