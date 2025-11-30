# Legacy Vault - Testing Checklist

## 🌐 Development Server
**URL**: http://localhost:3000

---

## ✅ Features to Test

### 1. Authentication & Basic Flow
- [ ] **Sign Up**: Create a new account at `/signup`
- [ ] **Login**: Log in at `/login`
- [ ] **Dashboard**: Verify you land on `/dashboard` after login
- [ ] **Logout**: Test logout from user menu

### 2. File Upload & Management (`/dashboard/files`)
- [ ] **Upload Single File**: Click "Upload File" and upload a document
- [ ] **Upload Multiple Files**: Select multiple files at once
- [ ] **View Files**: Check both List and Grid views
- [ ] **Search Files**: Use the search bar to find files
- [ ] **Filter by Category**: Test category dropdown filter
- [ ] **Download File**: Download and verify file decrypts correctly
- [ ] **Delete File**: Delete a file with confirmation

### 3. Bulk Operations (NEW! `/dashboard/files`)
- [ ] **Select Files**: Click checkboxes to select individual files
- [ ] **Select All**: Click the header checkbox to select all files
- [ ] **Bulk Delete**: 
  - Select 2-3 files
  - Click "Delete Selected"
  - Confirm deletion
  - Verify success message
- [ ] **Bulk Category Change**:
  - Select multiple files
  - Use "Change Category" dropdown
  - Select new category
  - Verify files updated
- [ ] **Export to CSV**:
  - Click "Export All" button
  - Verify CSV downloads with correct data
- [ ] **Clear Selection**: Test "Clear Selection" button

### 4. Beneficiary Management (`/dashboard/beneficiaries`)
- [ ] **Add Beneficiary**: Add a new beneficiary with name and email
- [ ] **View Beneficiaries**: See list of beneficiaries
- [ ] **Send Invitation**: Click "Invite" button on pending beneficiary
- [ ] **Check Email**: Verify invitation email sent (check Resend dashboard)
- [ ] **Remove Beneficiary**: Delete a beneficiary

### 5. Activity Dashboard (NEW! `/dashboard/activity`)
- [ ] **View Activity Log**: See all recent actions
- [ ] **Filter by Action Type**: 
  - Test "All Actions"
  - Test "File Uploads"
  - Test "File Deletions"
  - Test "Beneficiary Added"
  - Test "Invitations Sent"
- [ ] **Export Activity**: Click "Export" to download CSV
- [ ] **Verify Logging**: 
  - Upload a file, check it appears in activity
  - Delete a file, check it appears in activity
  - Add beneficiary, check it appears in activity

### 6. Storage Management (NEW! `/dashboard/storage`)
- [ ] **View Storage Quota**: Check usage percentage and progress bar
- [ ] **Category Breakdown**: Verify files grouped by category
- [ ] **Largest Files**: See top 10 largest files
- [ ] **Cleanup Suggestions**: Check if suggestions appear (need old/large files)
- [ ] **Storage Plans**: View upgrade options

### 7. Settings & Legacy Transfer (`/dashboard/settings`)
- [ ] **View Settings**: Check settings page loads
- [ ] **Legacy Settings**: Configure death protocol settings
- [ ] **Update Settings**: Save changes and verify

---

## 🎨 UI/UX to Verify

### Visual Elements
- [ ] **Dark Mode**: Toggle dark mode (if available)
- [ ] **Responsive Design**: Resize browser window, check mobile view
- [ ] **Loading States**: Verify spinners show during operations
- [ ] **Toast Notifications**: Check toast messages appear for actions
- [ ] **Empty States**: Check empty state messages when no data

### Navigation
- [ ] **Sidebar Navigation**: Click through all menu items
- [ ] **Active States**: Verify current page highlighted in sidebar
- [ ] **Mobile Menu**: Test hamburger menu on mobile

---

## 🔍 Key Things to Look For

### Performance
- ✅ Pages load quickly
- ✅ File uploads show progress
- ✅ No console errors (press F12 to check)
- ✅ Smooth animations and transitions

### Data Integrity
- ✅ Files upload and download correctly
- ✅ File encryption/decryption works
- ✅ Activity log captures all actions
- ✅ Storage stats are accurate

### Error Handling
- ✅ Try uploading very large file (>50MB)
- ✅ Try invalid file types
- ✅ Test with no internet (should show errors)
- ✅ Test bulk operations with no selection

---

## 🐛 Common Issues to Check

1. **File Upload Errors**:
   - Check browser console for errors
   - Verify Supabase storage bucket exists
   - Check .env.local has correct credentials

2. **Activity Log Empty**:
   - Perform some actions (upload, delete)
   - Refresh the activity page
   - Check database has activity_log table

3. **Storage Stats Wrong**:
   - Upload a few files first
   - Refresh storage page
   - Check calculations match actual files

4. **Bulk Operations Not Working**:
   - Select files using checkboxes
   - Verify bulk action bar appears
   - Check console for errors

---

## 📊 Quick Test Workflow

**5-Minute Quick Test:**
1. Login → Upload 3 files → View in both list/grid
2. Select 2 files → Bulk delete → Check activity log
3. Go to Storage → Verify stats updated
4. Add beneficiary → Send invite → Check activity
5. Export activity to CSV → Verify download

**Full Test (15-20 minutes):**
- Go through all checkboxes above
- Test edge cases (empty states, errors)
- Verify all new features work

---

## 🎯 Priority Testing Areas

### HIGH PRIORITY (Test First):
1. ✅ File upload/download/delete
2. ✅ Bulk operations (select, delete, category change)
3. ✅ Activity logging
4. ✅ Storage management

### MEDIUM PRIORITY:
1. ✅ Beneficiary invitations
2. ✅ Export functionality
3. ✅ Filters and search

### LOW PRIORITY:
1. ✅ UI polish and animations
2. ✅ Empty states
3. ✅ Responsive design

---

## 📝 Notes

- **Browser Console**: Keep F12 open to catch any errors
- **Network Tab**: Check API calls are successful
- **Supabase Dashboard**: Verify data in database matches UI
- **Email Testing**: Use Resend dashboard to see sent emails

---

## ✨ New Features Since Last Session

1. **Activity Dashboard** - Complete logging system
2. **Storage Management** - Quota tracking and analytics
3. **Bulk Operations** - Multi-select and bulk actions
4. **Enhanced UX** - Toast notifications throughout

Test these thoroughly as they're brand new!
