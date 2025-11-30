#!/bin/bash

echo "🧹 Cleaning up Legacy Vault repository..."

# Create directories for organization
mkdir -p docs/sessions
mkdir -p docs/guides
mkdir -p database

# Move important documentation to docs/
echo "📁 Moving documentation files..."
mv PRODUCTION-DEPLOYMENT.md docs/ 2>/dev/null
mv SETUP.md docs/ 2>/dev/null
mv README.md docs/README-original.md 2>/dev/null

# Move session summaries to docs/sessions/
echo "📝 Moving session summaries..."
mv SESSION-SUMMARY*.md docs/sessions/ 2>/dev/null
mv UAT-SESSION*.md docs/sessions/ 2>/dev/null
mv FINAL-UAT-REPORT.md docs/sessions/ 2>/dev/null
mv UAT-SUCCESS-SUMMARY.md docs/sessions/ 2>/dev/null
mv PROJECT-COMPLETE.md docs/sessions/ 2>/dev/null

# Move guides to docs/guides/
echo "📚 Moving guides..."
mv ACTIVITY-DASHBOARD-SUMMARY.md docs/guides/ 2>/dev/null
mv BULK-OPERATIONS-SUMMARY.md docs/guides/ 2>/dev/null
mv DATABASE-FIX.md docs/guides/ 2>/dev/null
mv DEPLOYMENT-QUICK-START.md docs/guides/ 2>/dev/null
mv DIAGNOSTIC-GUIDE.md docs/guides/ 2>/dev/null
mv EMAIL-INVITATIONS-GUIDE.md docs/guides/ 2>/dev/null
mv EMAIL-TROUBLESHOOTING.md docs/guides/ 2>/dev/null
mv FIX-UPLOAD-ERROR.md docs/guides/ 2>/dev/null
mv MEMORIES-FEATURE.md docs/guides/ 2>/dev/null
mv PROJECT-TASKS.md docs/guides/ 2>/dev/null
mv QUICK-FIX.md docs/guides/ 2>/dev/null
mv STORAGE-MANAGEMENT-SUMMARY.md docs/guides/ 2>/dev/null
mv TESTING-CHECKLIST.md docs/guides/ 2>/dev/null

# Move SQL files to database/
echo "🗄️  Moving database files..."
mv *.sql database/ 2>/dev/null

# Remove temporary/debug files
echo "🗑️  Removing temporary files..."
rm -f check-uploads.ts
rm -f legacy-vault.code-workspace
rm -f deploy.sh

# Remove .env.local (should not be in git anyway)
echo "🔒 Removing environment files..."
rm -f .env.local

echo ""
echo "✅ Cleanup complete!"
echo ""
echo "📊 Repository structure:"
tree -L 2 -I 'node_modules|.next' || ls -la

echo ""
echo "📝 Next steps:"
echo "1. Review the cleaned structure"
echo "2. Create a new README.md for the project"
echo "3. Update .gitignore if needed"
echo "4. Initialize git and push to GitHub"
