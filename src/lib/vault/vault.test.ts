import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { webcrypto } from 'node:crypto'
import {
    createInviteToken,
    decryptFile,
    decryptSecret,
    encryptFile,
    encryptSecret,
    hashInviteToken,
    wrapKey,
} from './crypto'
import { escapeHtml } from './html'
import {
    FILE_LIST_COLUMNS,
    assertAllowedUpload,
    assertWithinQuota,
    resolveMimeType,
    storageObjectPath,
} from './policy'
import { isInviteToken } from './tokens'
import { accessSentence, assertInviteAcknowledged, immediateAccessSentence } from './beneficiary-access'
import { beneficiaryInviteHtml } from './beneficiary-email'
import { firmDemoLink } from '../firms/demo'
import { FIRM_FEATURES, FIRM_STEPS, featureBadge } from '../firms/features'
import { FIRM_PAGE_DESCRIPTION, FIRM_PAGE_TITLE, FIRM_PILOT_PRICE } from '../firms/pricing'
import { PRODUCT_NAME, PRODUCT_TITLE } from '../product'
import { isObfuscatedExistingUser, messageForAuthError, messageForResendConfirmation, signupPasswordSchema } from '../auth/credentials'

if (typeof globalThis.crypto === 'undefined') {
    Object.defineProperty(globalThis, 'crypto', { value: webcrypto })
}

let failed = 0

function assert(condition: unknown, message: string) {
    if (!condition) {
        failed += 1
        console.error(`FAIL ${message}`)
    } else {
        console.log(`ok ${message}`)
    }
}

function assertThrows(fn: () => unknown, message: string) {
    try {
        fn()
        failed += 1
        console.error(`FAIL ${message}`)
    } catch {
        console.log(`ok ${message}`)
    }
}

const master = Buffer.alloc(32, 7)
const plaintext = Buffer.from('legacy vault file')
const encrypted = encryptFile(plaintext, master)
const decrypted = decryptFile(encrypted.body, encrypted.wrappedKey, master)
assert(decrypted.equals(plaintext), 'file roundtrip')
assert(!encrypted.wrappedKey.includes(plaintext.toString('base64')), 'wrapped key is not the file')
assert(encrypted.wrappedKey.startsWith('v1.'), 'wrapped key is versioned')
assertThrows(() => decryptFile(encrypted.body, wrapKey(Buffer.alloc(32, 1), master), master), 'wrong file key fails')

const secret = encryptSecret('correct horse', master)
assert(secret.startsWith('v1.'), 'password ciphertext is versioned')
assert(!secret.includes('correct horse'), 'password ciphertext hides plaintext')
assert(decryptSecret(secret, master) === 'correct horse', 'password roundtrip')

const token = createInviteToken()
assert(isInviteToken(token), 'invite token shape')
const tokenHash = hashInviteToken(token)
assert(tokenHash !== token && tokenHash.length === 64, 'invite hash is not the token')

assert(escapeHtml(`<b onclick="alert('x')">&`) === '&lt;b onclick=&quot;alert(&#39;x&#39;)&quot;&gt;&amp;', 'html escape')

const userId = '11111111-1111-4111-8111-111111111111'
const fileId = '22222222-2222-4222-8222-222222222222'
assert(storageObjectPath(userId, fileId) === `${userId}/${fileId}`, 'object path is user id then file id')
assertThrows(() => storageObjectPath(userId, 'encrypted/123'), 'public encrypted prefix is rejected')

assert(resolveMimeType('application/pdf', 'a.pdf') === 'application/pdf', 'pdf is allowed')
assert(resolveMimeType('application/octet-stream', 'a.pdf') === 'application/pdf', 'pdf extension is allowed')
assert(resolveMimeType('application/x-msdownload', 'a.exe') === null, 'executables are rejected')
assert(assertAllowedUpload({ size: 10, type: 'image/png', name: 'a.png' }) === 'image/png', 'png upload is allowed')
assertThrows(() => assertAllowedUpload({ size: 50 * 1024 * 1024 + 1, type: 'image/png', name: 'a.png' }), 'oversize upload is rejected')

const limit = 100
assertWithinQuota(40, 60, limit)
assertThrows(() => assertWithinQuota(41, 60, limit), 'quota overflow is rejected')

for (const column of ['encryption_key', 'storage_path', 'password']) {
    assert(!FILE_LIST_COLUMNS.split(',').map((part) => part.trim()).includes(column), `list columns omit ${column}`)
}

const root = join(fileURLToPath(new URL('.', import.meta.url)), '../../..')
for (const removed of [
    'database/dev-auth-bypass.sql',
    'database/fix-all-rls.sql',
    'src/lib/storage.ts',
    'src/lib/crypto.ts',
]) {
    assert(!existsSync(join(root, removed)), `${removed} is not on the setup path`)
}

const databaseDir = join(root, 'database')
for (const name of readdirSync(databaseDir)) {
    const sql = readFileSync(join(databaseDir, name), 'utf8')
    assert(!/DISABLE ROW LEVEL SECURITY/i.test(sql), `${name} does not disable row-level security`)
    assert(!/DROP NOT NULL/i.test(sql), `${name} does not drop user_id requirement`)
}

const storagePolicies = readFileSync(join(databaseDir, 'storage-policies.sql'), 'utf8')
assert(!/TO public/i.test(storagePolicies), 'storage policies are not public')
assert(!/CREATE POLICY "Dev:/i.test(storagePolicies), 'storage policies do not create allow-all rules')
assert(storagePolicies.includes("auth.uid()::text = (storage.foldername(name))[1]"), 'storage policies require the user id folder')

const restore = readFileSync(join(databaseDir, 'restore-security.sql'), 'utf8')
assert(restore.includes('accept_beneficiary_invite'), 'restore installs single-use invite acceptance')
assert(!/WHERE email = NEW\.email/i.test(restore), 'restore does not activate every invite for an email')
assert(restore.includes('vault_file_secret'), 'restore installs the server key reader')

const signupTrigger = readFileSync(join(databaseDir, 'fix-signup-trigger.sql'), 'utf8')
assert(!/WHERE email = NEW\.email/i.test(signupTrigger), 'signup script does not link every beneficiary with that email')
assert(signupTrigger.includes("p_token !~ '^[A-Za-z0-9_-]{43}$'"), 'invite acceptance checks one token')

function walk(dir: string, found: string[] = []) {
    for (const entry of readdirSync(dir)) {
        const path = join(dir, entry)
        if (statSync(path).isDirectory()) {
            if (entry !== 'node_modules' && entry !== '.next') walk(path, found)
        } else if (/\.(ts|tsx)$/.test(entry)) {
            found.push(path)
        }
    }
    return found
}

for (const path of [...walk(join(root, 'src/app')), ...walk(join(root, 'src/components'))]) {
    const source = readFileSync(path, 'utf8')
    if (!source.includes("'use client'") && !source.includes('"use client"')) continue
    assert(!source.includes('supabase/client'), `${path} does not query Supabase from the browser`)
    assert(!source.includes('encryption_key'), `${path} does not handle file keys`)
    assert(!source.includes('storage_path'), `${path} does not handle object paths`)
}

for (const path of walk(join(root, 'src'))) {
    if (path.endsWith(`${join('supabase', 'client.ts')}`) || path.endsWith('vault.test.ts')) continue
    const source = readFileSync(path, 'utf8')
    assert(
        !source.includes("from '@/lib/supabase/client'") && !source.includes("from './supabase/client'"),
        `${path} does not import the browser Supabase client`,
    )
}

const csp = readFileSync(join(root, 'vercel.json'), 'utf8')
assert(csp.includes("connect-src 'self'"), 'CSP connect-src is this app')
assert(!csp.includes('supabase.co'), 'CSP does not connect to Supabase')
assert(!csp.includes('unsafe-eval'), 'CSP does not allow unsafe-eval')

function assertNoEncryptionClaims(source: string, label: string) {
    const withoutDenials = source
        .replace(/not a zero-knowledge service/gi, '')
        .replace(/Is this zero-knowledge \/ end-to-end encrypted\?/gi, '')
        .replace(/not client-side encryption/gi, '')
        .replace(/not end-to-end encryption/gi, '')
    assert(!/military-grade/i.test(source), `${label} does not say military-grade`)
    assert(!/zero-knowledge/i.test(withoutDenials), `${label} does not claim zero-knowledge`)
    assert(!/client-side encryption/i.test(withoutDenials), `${label} does not claim client-side encryption`)
    assert(!/end-to-end encryption/i.test(withoutDenials), `${label} does not claim end-to-end encryption`)
}

const landing = readFileSync(join(root, 'src/app/page.tsx'), 'utf8')
assert(!/never leave your device/i.test(landing), 'landing page does not claim keys stay on the device')
assertNoEncryptionClaims(landing, 'landing page')
assert(/server-side AES-256-GCM/i.test(landing), 'landing page describes server-side AES-256-GCM')
assert(/Coming soon/.test(landing), 'landing page marks legacy release as coming soon')
assert(!/takes care of the rest/i.test(landing), 'landing page does not say the vault releases assets on its own')

const settingsPage = readFileSync(join(root, 'src/app/dashboard/settings/page.tsx'), 'utf8')
assert(/Coming soon/.test(settingsPage), 'settings page marks legacy release as coming soon')
assert(!/we will email you/i.test(settingsPage), 'settings page does not promise check-in email')
assert(!/full ownership/i.test(settingsPage), 'settings page does not say a saved beneficiary receives ownership')

const releaseJob = readFileSync(join(root, 'docs/release-job.md'), 'utf8')
assert(/not built/i.test(releaseJob), 'release job doc says the scheduler is not built')
assert(!/"crons"/.test(readFileSync(join(root, 'vercel.json'), 'utf8')), 'vercel.json does not schedule the release job')
assert(!existsSync(join(root, 'src/app/api/cron')), 'release job is not implemented as an API route')

const authErrorPage = readFileSync(join(root, 'src/app/auth/auth-code-error/page.tsx'), 'utf8')
const authErrorForm = readFileSync(join(root, 'src/app/auth/auth-code-error/auth-code-error-form.tsx'), 'utf8')
const authActions = readFileSync(join(root, 'src/app/auth/actions.ts'), 'utf8')
assert(/expired/i.test(authErrorPage + authErrorForm), 'auth error page explains an expired link')
assert(/Resend confirmation email/.test(authErrorForm), 'auth error page can resend confirmation')
assert(authActions.includes("type: 'signup'") && authActions.includes('.resend('), 'auth library resend is used for signup confirmation')

for (const page of ['privacy', 'terms', 'security']) {
    const source = readFileSync(join(root, 'src/app', page, 'page.tsx'), 'utf8')
    assert(source.includes('support@nextgen-vault.com'), `${page} lists the support address`)
    assert(source.includes('Poietes LLC'), `${page} names Poietes LLC`)
    assert(source.includes('https://poietes.org'), `${page} links to poietes.org`)
    assert(/template for legal review/i.test(source), `${page} is marked as a template for legal review`)
}
const publicFooter = readFileSync(join(root, 'src/components/public-footer.tsx'), 'utf8')
assert(publicFooter.includes('href="/security"'), 'footer links to security')
assert(publicFooter.includes('src/app/security/page.tsx'), 'security link renders only when that route exists')
assert(publicFooter.includes('href="/for-firms"'), 'footer links to for firms')
assert(readFileSync(join(root, 'src/app/page.tsx'), 'utf8').includes('<PublicFooter'), 'landing page uses the shared footer')

const readme = readFileSync(join(root, 'README.md'), 'utf8')
assert(readme.startsWith('# NextGen Vault'), 'README title is NextGen Vault')
assert(readme.includes('Your secure legacy vault'), 'README describes it as a legacy vault')
assert(readme.includes('support@nextgen-vault.com'), 'README names the security contact')
assert(!readme.includes('Legacy Vault'), 'README does not use Legacy Vault as the product name')
assert(!/\bMIT\b/.test(readme), 'README does not claim the MIT license')
assert(/Next\.js 16/.test(readme), 'README names Next.js 16')
assert(!/Next\.js 15/.test(readme) && !/Next\.js-15/.test(readme), 'README does not claim Next.js 15')
assert(!/rate limiting/i.test(readme), 'README does not claim rate limiting')

const license = readFileSync(join(root, 'LICENSE'), 'utf8')
assert(license.includes('Copyright (c) 2026 Poietes LLC'), 'LICENSE copyright is Poietes LLC 2026')
assert(license.includes('All rights reserved'), 'LICENSE reserves all rights')
assert(!/Permission is hereby granted/.test(license), 'LICENSE is not the MIT license')
assert(license.includes('support@nextgen-vault.com'), 'LICENSE names the security contact')
const packageJson = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { license?: string; private?: boolean }
assert(packageJson.license === 'UNLICENSED', 'package.json license is UNLICENSED')
assert(packageJson.private === true, 'package.json is private')

assert(existsSync(join(root, '.github/workflows/ci.yml')), 'CI workflow exists')
assert(existsSync(join(root, '.github/dependabot.yml')), 'Dependabot config exists')

for (const path of walk(join(root, 'src'))) {
    if (path.endsWith('vault.test.ts')) continue
    assertNoEncryptionClaims(readFileSync(path, 'utf8'), path)
}

assert(PRODUCT_NAME === 'NextGen Vault', 'the product name is NextGen Vault')
assert(PRODUCT_TITLE === 'NextGen Vault: your secure legacy vault', 'the title describes a legacy vault')
const rootLayout = readFileSync(join(root, 'src/app/layout.tsx'), 'utf8')
assert(rootLayout.includes('PRODUCT_TITLE'), 'the root title tag uses the product title')
assert(!rootLayout.includes('Legacy Vault'), 'the root title does not say Legacy Vault')
for (const path of walk(join(root, 'src'))) {
    if (path.endsWith('.test.ts')) continue
    assert(!readFileSync(path, 'utf8').includes('Legacy Vault'), `${path} does not use Legacy Vault as the product name`)
}

assert(!signupPasswordSchema.safeParse('Abcdef12').success, '8-character password is rejected')
assert(!signupPasswordSchema.safeParse('Abcdefghij').success, 'password without a number or symbol is rejected')
assert(!signupPasswordSchema.safeParse('Abcdefg123').success, 'password without a symbol is rejected')
assert(signupPasswordSchema.safeParse('Abcdef123!').success, 'password with length, case, number, and symbol is accepted')
assert(
    messageForAuthError({ code: 'email_not_confirmed', message: 'Email not confirmed' }, 'login').includes('Confirm your email'),
    'unconfirmed email is explained on login',
)
assert(
    messageForAuthError({ code: 'weak_password', name: 'AuthWeakPasswordError', message: 'Password should be at least 10 characters' }, 'signup').includes('10 characters'),
    'weak password uses the Supabase rule',
)
assert(
    messageForAuthError({ code: 'invalid_credentials', message: 'Invalid login credentials' }, 'login') === 'Invalid email or password',
    'unknown login failures stay generic',
)
const resent = messageForResendConfirmation(null)
assert('message' in resent && resent.message.includes('sent a new link'), 'a successful resend tells the user to check email')
const resentLimited = messageForResendConfirmation({ code: 'over_email_send_rate_limit', status: 429 })
assert('error' in resentLimited && resentLimited.error.includes('Wait a minute'), 'resend rate limits are explained')
const resentOffline = messageForResendConfirmation({ message: 'fetch failed' })
assert('error' in resentOffline && resentOffline.error.includes('could not send'), 'a failed auth request does not claim the email was sent')
const resentUnknown = messageForResendConfirmation({ code: 'user_not_found', status: 400, message: 'User not found' })
assert('message' in resentUnknown, 'an unknown address stays on the check-your-inbox message')
assert(isObfuscatedExistingUser([]), 'empty identities means the email is already registered')
assert(!isObfuscatedExistingUser([{ id: '1' }]), 'a new identity is a new account')

const signupPage = readFileSync(join(root, 'src/app/signup/signup-form.tsx'), 'utf8')
assert(signupPage.includes('minLength={10}'), 'signup field requires 10 characters')
assert(!signupPage.includes('at least 6 characters'), 'signup copy no longer says 6 characters')

const adaName = 'Ada Lovelace'
const immediateSentence = immediateAccessSentence(adaName)
assert(immediateSentence === 'Once Ada Lovelace accepts, they can view and download all files in this vault.', 'immediate access sentence names the beneficiary')
assert(accessSentence('on_release', adaName).includes('only after you release access'), 'on_release sentence waits for release')
assertThrows(() => assertInviteAcknowledged(false), 'invite is blocked without the access checkbox')
assertThrows(() => assertInviteAcknowledged(undefined), 'invite is blocked when acknowledgement is missing')
assertInviteAcknowledged(true)

const immediateEmail = beneficiaryInviteHtml({
    name: '<Ada>',
    inviteLink: 'https://example.com/signup?invite=abc',
    accessMode: 'immediate',
    productName: 'Legacy Vault',
})
assert(immediateEmail.includes(escapeHtml(immediateAccessSentence('<Ada>'))), 'immediate invite email contains the access sentence')
assert(immediateEmail.includes('&lt;Ada&gt;'), 'beneficiary name is escaped in the invite email')
assert(!immediateEmail.includes('<Ada>'), 'raw beneficiary name is not inserted into the email')
const waitingEmail = beneficiaryInviteHtml({
    name: adaName,
    inviteLink: 'https://example.com/signup?invite=abc',
    accessMode: 'on_release',
    productName: 'Legacy Vault',
})
assert(waitingEmail.includes('only after you release access'), 'on_release invite email does not grant access on acceptance')
assert(!waitingEmail.includes(immediateAccessSentence(adaName)), 'on_release invite email does not claim immediate access')

function acceptFunction(sql: string): string {
    const start = sql.indexOf('CREATE OR REPLACE FUNCTION public.accept_beneficiary_invite')
    const end = sql.indexOf('REVOKE ALL ON FUNCTION public.accept_beneficiary_invite')
    return sql.slice(start, end)
}

for (const script of ['restore-security.sql', 'fix-signup-trigger.sql']) {
    const sql = readFileSync(join(databaseDir, script), 'utf8')
    const acceptSql = acceptFunction(sql)
    assert(acceptSql.includes("v_access_mode = 'immediate'"), `${script} gates the grant on immediate access`)
    const outsideImmediate = acceptSql.replace(/IF v_access_mode = 'immediate' THEN[\s\S]*?END IF;/, '')
    assert(!outsideImmediate.includes('INSERT INTO public.vault_access_grants'), `${script} does not grant access on every acceptance`)
    assert(sql.includes('release_beneficiary_access'), `${script} installs manual release`)
    assert(sql.includes("CHECK (access_mode IN ('immediate', 'on_release'))"), `${script} limits access_mode`)
    assert(/beneficiary_id UUID NOT NULL REFERENCES beneficiaries\(id\) ON DELETE CASCADE/.test(sql), `${script} deletes the grant when the beneficiary is removed`)
}

const inviteRoute = readFileSync(join(root, 'src/app/api/beneficiaries/invite/route.ts'), 'utf8')
assert(inviteRoute.includes('assertInviteAcknowledged'), 'invite route requires the access acknowledgement')
assert(inviteRoute.includes('beneficiaryInviteHtml'), 'invite route sends the access sentence')
const sharingSource = readFileSync(join(root, 'src/app/vault/sharing.ts'), 'utf8')
assert(sharingSource.includes("'release'"), 'releasing access is logged')
assert(sharingSource.includes("'revoke'"), 'revoking a beneficiary is logged')
const beneficiariesPage = readFileSync(join(root, 'src/app/dashboard/beneficiaries/page.tsx'), 'utf8')
assert(beneficiariesPage.includes('they can view and download all files in this vault'), 'beneficiaries page states immediate access plainly')
assert(beneficiariesPage.includes('Release access now'), 'owner can release access')
const addDialog = readFileSync(join(root, 'src/components/add-beneficiary-dialog.tsx'), 'utf8')
assert(addDialog.includes('accessSentence'), 'add beneficiary dialog states when access starts')
const inviteDialog = readFileSync(join(root, 'src/components/invite-beneficiary-dialog.tsx'), 'utf8')
assert(inviteDialog.includes('acknowledgedAccess: true'), 'the invite dialog sends the checkbox confirmation')
assert(inviteDialog.includes('disabled={loading || !acknowledged}'), 'the invite cannot be sent with the checkbox clear')

assert(FIRM_PAGE_TITLE === 'NextGen Vault for Firms', 'for-firms title is NextGen Vault for Firms')
assert(
    FIRM_PAGE_DESCRIPTION === "Give each client a secure, encrypted vault for their estate documents, carrying your firm's name. Founding-firm pilot: $99/month for 25 client vaults.",
    'for-firms meta description matches the copy doc',
)
assert(FIRM_PILOT_PRICE.label === '$99/mo for 25 vaults (founding-firm pilot)', 'pilot price label is the single display string')
assert(FIRM_PILOT_PRICE.monthly === '$99 / month', 'pilot table price is $99 / month')
assert(FIRM_PILOT_PRICE.vaults === '25 client vaults', 'pilot includes 25 client vaults')
assert(FIRM_PILOT_PRICE.seatLimit === 25, 'pilot seat limit is 25')

const forFirmsPage = readFileSync(join(root, 'src/app/for-firms/page.tsx'), 'utf8')
assert(forFirmsPage.includes('export const metadata'), 'for-firms exports metadata')
assert(forFirmsPage.includes('FIRM_PAGE_TITLE'), 'for-firms title comes from the page config')
assert(forFirmsPage.includes('FIRM_PAGE_DESCRIPTION'), 'for-firms description comes from the page config')
assert(forFirmsPage.includes('FIRM_PILOT_PRICE.label'), 'for-firms shows the price label from config')
assert(forFirmsPage.includes('FIRM_PILOT_PRICE.monthly'), 'for-firms shows the monthly price from config')
assert(forFirmsPage.includes('FIRM_PILOT_PRICE.vaults'), 'for-firms shows the vault count from config')
assert(!forFirmsPage.includes('$99'), 'for-firms page does not hard-code the price')
assert(!/Legacy Vault/.test(forFirmsPage), 'for-firms page does not say Legacy Vault')
assert(!/cal\.com/i.test(forFirmsPage), 'for-firms page does not hard-code a booking URL')
assert(/server-side AES-256-GCM/.test(forFirmsPage), 'for-firms security copy says server-side AES-256-GCM')
assert(/not a zero-knowledge service/.test(forFirmsPage), 'for-firms says this is not a zero-knowledge service')
assert(/no SOC 2 yet/i.test(forFirmsPage), 'for-firms says there is no SOC 2 yet')
for (const banned of ['retention', 'refund', 'cancellation', 'liability', 'military-grade', 'client-side encryption']) {
    assert(!new RegExp(banned, 'i').test(forFirmsPage), `for-firms page does not say ${banned}`)
}

const firmCopy = [
    forFirmsPage,
    readFileSync(join(root, 'src/lib/firms/features.ts'), 'utf8'),
    readFileSync(join(root, 'src/lib/firms/pricing.ts'), 'utf8'),
].join('\n')
const firmCopyWithoutAllowList = firmCopy
    .replace(/not a zero-knowledge service/gi, '')
    .replace(/Is this zero-knowledge \/ end-to-end encrypted\?/gi, '')
assert(!/zero-knowledge/i.test(firmCopyWithoutAllowList), 'for-firms zero-knowledge wording is only the allow-listed phrases')
assert(!/end-to-end/i.test(firmCopyWithoutAllowList), 'for-firms end-to-end wording is only the allow-listed question')

assert(featureBadge('live') === 'Live', 'live features badge says Live')
assert(featureBadge('coming_soon') === 'Coming soon', 'unshipped features badge says Coming soon')
assert(FIRM_FEATURES.some((feature) => feature.status === 'coming_soon'), 'some firm features are still coming soon')
assert(FIRM_STEPS.every((step) => step.status === 'live'), 'white-label steps are live')
assert(FIRM_FEATURES.find((feature) => feature.id === 'release')?.status === 'live', 'manual release controls are live')
assert(FIRM_FEATURES.find((feature) => feature.id === 'branding')?.status === 'live', 'firm branding is live')
assert(FIRM_FEATURES.find((feature) => feature.id === 'full-export')?.status === 'live', 'full export is live')
assert(!forFirmsPage.includes('in development'), 'for-firms does not say branding is in development')

const unsetDemo = firmDemoLink('')
assert(unsetDemo.label === 'Email us for a demo', 'missing demo URL asks the visitor to email')
assert(unsetDemo.href === 'mailto:support@nextgen-vault.com?subject=Firm%20demo', 'missing demo URL uses the support mailbox')
const setDemo = firmDemoLink('https://example.com/firm-demo')
assert(setDemo.href === 'https://example.com/firm-demo' && setDemo.label === 'Book a 20-minute demo', 'demo URL comes from NEXT_PUBLIC_FIRM_DEMO_URL')
assert(readFileSync(join(root, 'src/lib/firms/demo.ts'), 'utf8').includes('NEXT_PUBLIC_FIRM_DEMO_URL'), 'demo helper reads NEXT_PUBLIC_FIRM_DEMO_URL')
assert(forFirmsPage.includes('firmDemoLink'), 'for-firms demo buttons use the env helper')
assert(!/cal\.com/i.test(readFileSync(join(root, 'src/lib/firms/demo.ts'), 'utf8')), 'demo helper does not hard-code a booking URL')

const sessionMiddleware = readFileSync(join(root, 'src/lib/supabase/middleware.ts'), 'utf8')
assert(sessionMiddleware.includes("startsWith('/dashboard')"), 'auth redirect is limited to the dashboard')
assert(!sessionMiddleware.includes('/for-firms'), 'middleware does not redirect /for-firms')

if (failed > 0) {
    console.error(`${failed} failed`)
    process.exit(1)
}
console.log('All vault security tests passed')
