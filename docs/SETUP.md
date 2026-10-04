# Legacy Vault - Setup Guide

## Database Setup

### 1. Create Supabase Storage Bucket

1. Go to your Supabase Dashboard → **Storage**
2. Click **New Bucket**
3. Configure the bucket:
   - **Name**: `vault-files`
   - **Public**: ❌ **No** (Keep it private)
   - **File size limit**: 50 MB (or adjust based on your needs)
   - **Allowed MIME types**: All types

### 2. Run Database Migration

1. Go to Supabase Dashboard → **SQL Editor**
2. Click **New Query**
3. Copy the contents of `supabase-schema.sql` and paste it into the editor
4. Click **Run** to execute the migration

This will create:
- `files` table - stores file metadata and encryption keys
- `beneficiaries` table - manages designated beneficiaries
- `file_permissions` table - controls file access permissions
- `activity_log` table - audit trail of all actions
- Row Level Security policies for data protection
- Performance indexes for faster queries

### 3. Configure Storage Policies (Optional but Recommended)

If you want additional storage-level security, you can add custom RLS policies for the storage bucket:

1. Go to Supabase Dashboard → **Storage** → `vault-files`
2. Click **Policies**
3. Add custom policies as needed (examples are commented in `supabase-schema.sql`)

### 4. Environment Variables

Make sure your `.env.local` file contains:

```env
NEXT_PUBLIC_SUPABASE_URL=your-supabase-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

## Features Implemented

### ✅ File Upload with Encryption
- **Drag & drop file upload** with visual feedback
- **Server-side AES-256-GCM encryption**
- **Automatic categorization** (Documents, Photos, Passwords, Financial, Medical, Other)
- **File metadata** with descriptions
- **Private storage** in Supabase Storage at `{userId}/{fileId}`

### ✅ Security Features
- **Server-side encryption**: The Next.js server encrypts files and passwords before insert
- **Wrapped file keys**: Database rows do not contain a key the browser can use
- **Row Level Security**: Database policies ensure users can only access their own data
- **API responses omit key material**

### ✅ Dashboard UI
- **Stats overview**: Storage usage, file count, categories
- **Recent files**: Quick access to recently uploaded files
- **Beneficiary management**: Placeholder for beneficiary features
- **Modern design**: Clean, professional interface

## How It Works

### File Upload Flow:
1. User selects files via drag & drop or file picker
2. The browser sends the file to a server action
3. The server checks type, size, and the plan storage limit
4. The server encrypts the file and stores it at `{userId}/{fileId}`
5. The wrapped key stays in the database and is not returned to the browser
6. Download decrypts on the server and returns the file bytes only

### Security Architecture:
- **Server-side encryption**: `VAULT_ENCRYPTION_KEY` never goes to the browser
- **Key storage**: File keys are wrapped before they are stored
- **Access control**: Row Level Security stays on, and the anon key cannot read vault tables
- **Audit trail**: All actions are logged in the activity_log table

## Next Steps

The following features can be implemented next:

### 1. File Management
- [ ] View all uploaded files in a table/grid
- [ ] Download and decrypt files
- [ ] Delete files
- [ ] Search and filter files
- [ ] File preview for images/PDFs

### 2. Authentication
- [ ] User registration and login
- [ ] Password reset
- [ ] Email verification
- [ ] Session management

### 3. Beneficiary Management
- [ ] Add/remove beneficiaries
- [ ] Invite beneficiaries via email
- [ ] Assign file access permissions
- [ ] Beneficiary acceptance workflow
- [ ] Time-based access (release after certain date)

### 4. Advanced Features
- [ ] File sharing links
- [ ] Expiring access
- [ ] Activity dashboard with logs
- [ ] Storage quota management
- [ ] File versioning
- [ ] Bulk operations
- [ ] Export/import functionality

### 5. Browser Extension
- [ ] Password manager integration
- [ ] Quick file upload
- [ ] Form autofill from vault
- [ ] Cross-browser support

## Testing the Upload Feature

1. Run the development server:
   ```bash
   npm run dev
   ```

2. Navigate to `/dashboard`

3. Click **"New Upload"** button

4. Drag & drop files or click to select

5. Choose a category and optionally add a description

6. Click **Upload** to encrypt and upload files

7. Check Supabase Dashboard:
   - **Storage** → `vault-files` → you should see encrypted files
   - **Table Editor** → `files` → you should see file metadata

## Troubleshooting

### "Access to file is blocked by gitignore"
This is expected for `.env.local`. Your environment variables are already configured.

### Upload fails with "Database error"
Make sure you've run the `supabase-schema.sql` migration in your Supabase SQL Editor.

### "Bucket not found"
Create the `vault-files` bucket in Supabase Dashboard → Storage.

### Connection errors
Verify your Supabase credentials in `.env.local` are correct.
