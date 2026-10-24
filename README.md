# NextGen Vault

**NextGen Vault: your secure legacy vault**

[![Next.js](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Backend-green)](https://supabase.com/)
[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

> **NextGen Vault** is a secure legacy vault for important files, documents, passwords, and memories to be passed on to trusted beneficiaries. Built with enterprise-grade security and modern web technologies.

🌐 **Live Demo**: [nextgen-vault.com](https://nextgen-vault.com)

---

## ✨ Features

### 🔐 Secure File Storage

- **Server-encrypted** file storage
- Support for documents, photos, videos, and more
- **Organized vault system** with categories and tags
- **Bulk operations** for efficient file management

### 👥 Beneficiary Management

- Add trusted beneficiaries to your vault
- **Granular permissions** (view, add, delete)
- **Email invitations** with secure onboarding
- **Legacy transfer protocol** with customizable activation

### 🔑 Password & Credentials Manager (Memories)

- Store social media logins and important passwords
- Secure credential sharing with beneficiaries
- Password vault encrypted on the server
- Photo and video attachments

### 📊 Activity Dashboard

- Real-time activity tracking
- File upload/download history
- Beneficiary access logs
- Storage usage analytics

### 🎯 Additional Features

- **Responsive design** - Works on desktop, tablet, and mobile
- **Dark mode support** - Modern, accessible UI
- **Real-time notifications** - Stay informed of vault activities
- **Search & filter** - Quickly find files and information
- **Storage management** - Track and optimize storage usage

---

## 🛠️ Tech Stack

### Frontend

- **[Next.js 16](https://nextjs.org/)** - React framework with App Router
- **[TypeScript](https://www.typescriptlang.org/)** - Type-safe development
- **[Tailwind CSS](https://tailwindcss.com/)** - Utility-first styling
- **[shadcn/ui](https://ui.shadcn.com/)** - Beautiful, accessible components

### Backend

- **[Supabase](https://supabase.com/)** - Backend as a Service
  - PostgreSQL database
  - Authentication & authorization
  - Row Level Security (RLS)
  - Storage with CDN
  - Real-time subscriptions

### Deployment

- **[Vercel](https://vercel.com/)** - Hosting and deployment
- **[Cloudflare](https://cloudflare.com/)** - DNS and CDN

---

## 🚀 Getting Started

### Prerequisites

- Node.js 18+ and npm
- Supabase account
- Git

### Installation

1. **Clone the repository**

   ```bash
   git clone https://github.com/yourusername/legacy-vault.git
   cd legacy-vault/web
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Set up environment variables**

   ```bash
   cp env.example .env.local
   ```

   Edit `.env.local` and add your Supabase credentials:

   ```env
   NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
   VAULT_ENCRYPTION_KEY=base64_32_byte_key
   ```

   Invitation email uses Proton Mail SMTP submission. A paid Proton plan with a custom domain is required. In Proton, open Settings > All settings > IMAP/SMTP > SMTP tokens, generate a token for the sending address, then set:

   ```env
   SMTP_HOST=smtp.protonmail.ch
   SMTP_PORT=587
   SMTP_USER=notifications@example.com
   SMTP_PASSWORD=the-smtp-token
   VAULT_EMAIL_FROM=NextGen Vault <notifications@example.com>
   ```

   `SMTP_USER` is the address paired with the token. `SMTP_PASSWORD` is that SMTP token, not the mailbox password. `VAULT_EMAIL_FROM` must be the same address or an alias on the token's domain. Port 587 uses STARTTLS; set `SMTP_PORT=465` for implicit TLS. Put the same variables in Vercel and redeploy. Leave the token out of git. If SMTP is not configured, the server logs that and invitation email fails gracefully.

4. **Set up the database**
   Run the SQL migrations in your Supabase project (in order):
   - `database/supabase-schema.sql`
   - `database/beneficiary-updates.sql`
   - `database/passwords-schema.sql`
   - `database/subscriptions-schema.sql`
   - `database/fix-signup-trigger.sql`
   - `database/storage-policies.sql`
   - `database/restore-security.sql`

   `restore-security.sql` keeps row-level security on, makes `vault-files` private, and limits object paths to `{userId}/{fileId}`. Do not run any script that disables row-level security.

5. **Create storage bucket**
   In Supabase Dashboard:
   - Create a bucket named `vault-files`
   - Keep it private
   - Apply `database/storage-policies.sql` if `restore-security.sql` has not already created the policies

6. **Run the development server**

   ```bash
   npm run dev
   ```

7. **Open your browser** 
   Navigate to [http://localhost:3000](http://localhost:3000)

---

## 📁 Project Structure

```txt
web/
├── src/
│   ├── app/              # Next.js App Router pages
│   │   ├── dashboard/    # Main dashboard
│   │   ├── files/        # File management
│   │   ├── beneficiaries/# Beneficiary management
│   │   ├── memories/     # Password manager
│   │   ├── activity/     # Activity logs
│   │   └── settings/     # User settings
│   ├── components/       # Reusable React components
│   │   ├── ui/          # shadcn/ui components
│   │   └── ...          # Custom components
│   ├── lib/             # Utility functions
│   │   ├── supabase/    # Supabase client & helpers
│   │   └── utils.ts     # Helper functions
│   └── types/           # TypeScript type definitions
├── database/            # SQL migrations and schemas
├── docs/               # Documentation
├── public/             # Static assets
└── package.json        # Dependencies
```

---

## 🗄️ Database Schema

### Core Tables

- **`files`** - User uploaded files and metadata
- **`beneficiaries`** - Beneficiary information and relationships
- **`file_permissions`** - Granular file access control
- **`passwords`** - Encrypted password storage (Memories)
- **`activity_log`** - Audit trail of all actions
- **`legacy_settings`** - User-specific legacy transfer settings

### Security

- **Row Level Security (RLS)** enabled on all tables
- **User-scoped policies** ensure data isolation
- **Encrypted storage** for sensitive data

---

## 🔒 Security Features

- ✅ **Row Level Security (RLS)** - Database-level access control
- ✅ **Email verification** - Required for all new accounts
- ✅ **Secure authentication** - Powered by Supabase Auth
- ✅ **Server-side encryption** - Files and passwords are encrypted before they are stored. API responses omit key material.
- ✅ **HTTPS only** - All traffic encrypted in transit
- ✅ **Security headers** - XSS, CSRF, and clickjacking protection

---

## 📚 Documentation

- **[Setup Guide](docs/SETUP.md)** - Detailed setup instructions
- **[Production Deployment](docs/PRODUCTION-DEPLOYMENT.md)** - Deploy to production
- **[Database Migrations](database/)** - SQL schemas and migrations
- **[Session Reports](docs/sessions/)** - Development session summaries
- **[Feature Guides](docs/guides/)** - Feature-specific documentation

---

## 🚢 Deployment

### Deploy to Vercel

1. **Push code to GitHub**

   ```bash
   git add .
   git commit -m "Initial commit"
   git push origin main
   ```

2. **Import to Vercel**
   - Go to [vercel.com/new](https://vercel.com/new)
   - Import your GitHub repository
   - Add environment variables
   - Deploy!

3. **Configure custom domain**
   - Add `nextgen-vault.com` in Vercel settings
   - Update DNS records in Cloudflare
   - Enable SSL/HTTPS

See [PRODUCTION-DEPLOYMENT.md](docs/PRODUCTION-DEPLOYMENT.md) for detailed deployment instructions.

---

## 🧪 Testing

```bash
# Run development server
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Lint code
npm run lint

# Typecheck
npm run typecheck

# Unit tests
npm test
```

---

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgments

- [Next.js](https://nextjs.org/) - The React Framework
- [Supabase](https://supabase.com/) - Open source Firebase alternative
- [shadcn/ui](https://ui.shadcn.com/) - Beautiful component library
- [Vercel](https://vercel.com/) - Deployment platform

---

## 📧 Contact

For questions or support, please open an issue or contact us at [support@nextgen-vault.com](mailto:support@nextgen-vault.com)

---

**Built with ❤️ for preserving digital legacies**
