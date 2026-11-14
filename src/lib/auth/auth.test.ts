import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
    EMAIL_CONFIRMATION_MESSAGE,
    PASSWORD_RESET_SENT,
    PASSWORD_RESET_SESSION_EXPIRED,
    RATE_LIMIT_MESSAGE,
    messageForAuthError,
    messageForPasswordReset,
    passwordResetEmailError,
    updatePasswordInputError,
} from './credentials'
import { isNextRedirect, isPublicSignInPath, safeNextPath } from './redirect'

const root = join(fileURLToPath(new URL('.', import.meta.url)), '../../..')

let failed = 0

function assert(condition: unknown, message: string) {
    if (!condition) {
        failed += 1
        console.error(`FAIL ${message}`)
    } else {
        console.log(`ok ${message}`)
    }
}

assert(safeNextPath('/update-password') === '/update-password', 'recovery next path is kept')
assert(safeNextPath('/dashboard?invite=accepted') === '/dashboard?invite=accepted', 'signup confirmation can return to the dashboard with a query')
assert(safeNextPath('/auth/callback?next=/update-password') === '/auth/callback?next=/update-password', 'a nested relative callback path is kept')
assert(safeNextPath(null) === '/dashboard', 'a missing next path uses the dashboard')
assert(safeNextPath('') === '/dashboard', 'an empty next path uses the dashboard')
assert(safeNextPath('   ') === '/dashboard', 'a blank next path uses the dashboard')
assert(safeNextPath('//evil.example') === '/dashboard', 'a protocol-relative next path is rejected')
assert(safeNextPath('///evil.example') === '/dashboard', 'a triple-slash next path is rejected')
assert(safeNextPath('https://evil.example') === '/dashboard', 'an absolute next URL is rejected')
assert(safeNextPath('http://evil.example/update-password') === '/dashboard', 'an http next URL is rejected')
assert(safeNextPath('/\\evil.example') === '/dashboard', 'a backslash next path is rejected')
assert(safeNextPath('/\\\\evil.example') === '/dashboard', 'a double-backslash next path is rejected')
assert(safeNextPath('javascript:alert(1)') === '/dashboard', 'a javascript next URL is rejected')
assert(safeNextPath('/%2f%2fevil.example') === '/dashboard', 'an encoded protocol-relative next path is rejected')
assert(safeNextPath('/%5c%5cevil.example') === '/dashboard', 'an encoded backslash next path is rejected')
assert(safeNextPath('/https://evil.example') === '/dashboard', 'a path that embeds a protocol is rejected')
assert(safeNextPath('/update-password\n') === '/dashboard', 'a next path with a newline is rejected')
assert(safeNextPath(' /update-password') === '/dashboard', 'a next path with leading space is rejected')
assert(safeNextPath('//evil.example', '/login') === '/login', 'a rejected next path uses the caller fallback')

assert(isPublicSignInPath('/login'), 'login is a public sign-in page')
assert(isPublicSignInPath('/signup'), 'signup is a public sign-in page')
assert(!isPublicSignInPath('/reset-password'), 'reset password stays available to a signed-in visitor')
assert(!isPublicSignInPath('/update-password'), 'update password stays available to a recovery session')
assert(!isPublicSignInPath('/dashboard'), 'the dashboard is not a public sign-in page')
assert(!isPublicSignInPath('/login/extra'), 'only the exact login path is a public sign-in page')

assert(isNextRedirect({ digest: 'NEXT_REDIRECT;replace;/dashboard;307;' }), 'a next redirect error is recognized')
assert(!isNextRedirect(new Error('nope')), 'a normal error is not a redirect')
assert(!isNextRedirect({ digest: 'NEXT_HTTP_ERROR_FALLBACK;404' }), 'a not-found digest is not a redirect')

assert(passwordResetEmailError('not-an-email') !== null, 'a reset address must be an email')
assert(passwordResetEmailError('') !== null, 'a blank reset address is rejected')
assert(passwordResetEmailError('  ') !== null, 'a whitespace reset address is rejected')
assert(passwordResetEmailError('person@example.com') === null, 'a normal reset address is accepted')
assert(passwordResetEmailError('  person@example.com  ') === null, 'a reset address is trimmed before validation')

const resetSent = messageForPasswordReset(null)
assert('message' in resetSent && resetSent.message === PASSWORD_RESET_SENT, 'a successful reset uses the neutral message')
const resetUnknown = messageForPasswordReset({ code: 'user_not_found', status: 400, message: 'User not found' })
assert('message' in resetUnknown && resetUnknown.message === PASSWORD_RESET_SENT, 'an unknown reset address stays on the neutral message')
const resetLimited = messageForPasswordReset({ code: 'over_email_send_rate_limit', status: 429, message: 'email rate limit exceeded' })
assert('error' in resetLimited && resetLimited.error === RATE_LIMIT_MESSAGE, 'a reset rate limit is explained')
const resetOffline = messageForPasswordReset({ message: 'fetch failed', status: 0 })
assert('error' in resetOffline && resetOffline.error.includes('could not send'), 'a failed reset request does not claim the email was sent')
assert(!PASSWORD_RESET_SENT.toLowerCase().includes('does not exist'), 'the reset message does not say the account is missing')

assert(updatePasswordInputError('short', 'short')?.includes('at least 10 characters'), 'a short new password is rejected')
assert(updatePasswordInputError('abcdefghij', 'abcdefghij')?.includes('uppercase'), 'a new password needs an uppercase letter')
assert(updatePasswordInputError('Abcdefghij', 'Abcdefghij')?.includes('number'), 'a new password needs a number')
assert(updatePasswordInputError('Abcdefg123', 'Abcdefg123')?.includes('symbol'), 'a new password needs a symbol')
assert(updatePasswordInputError('Abcdef123!', 'Abcdef123?') === 'Passwords do not match', 'a new password must match the confirmation')
assert(updatePasswordInputError('Abcdef123!', '')?.includes('Confirm your password'), 'the confirmation is required')
assert(updatePasswordInputError('Abcdef123!', 'Abcdef123!') === null, 'a matching strong password is accepted')
assert(
    messageForAuthError({ code: 'weak_password', name: 'AuthWeakPasswordError', message: 'Password should be at least 10 characters' }, 'update').includes('10 characters'),
    'a weak updated password uses the shared rule',
)
assert(
    messageForAuthError({ code: 'unexpected_failure', message: 'something else' }, 'update') === 'Could not update your password. Please try again.',
    'an unknown password update failure stays generic',
)
assert(messageForAuthError({ code: 'email_not_confirmed', message: 'Email not confirmed' }, 'login') === EMAIL_CONFIRMATION_MESSAGE, 'login still explains an unconfirmed email')

const loginForm = readFileSync(join(root, 'src/app/login/login-form.tsx'), 'utf8')
assert(!loginForm.includes('sonner') && !loginForm.includes('toast'), 'login shows its error in the form instead of a toast')
assert(loginForm.includes('setError(null)'), 'login clears the previous error on submit')
assert(loginForm.includes('setError(result.error)'), 'login renders the action error')
assert(loginForm.includes('border-red-200'), 'login uses the same red error box as signup')
assert(loginForm.includes('value={email}'), 'login keeps the email after a failed sign-in')
assert(loginForm.includes('EMAIL_CONFIRMATION_MESSAGE'), 'an unconfirmed login offers the confirmation flow')
assert(loginForm.includes('/auth/auth-code-error'), 'the unconfirmed login links to the resend confirmation page')
assert(loginForm.includes('isNextRedirect'), 'a successful login still follows the redirect')

const layout = readFileSync(join(root, 'src/app/layout.tsx'), 'utf8')
assert(layout.includes('from "sonner"'), 'the root layout imports the toaster')
assert(layout.includes('<Toaster richColors position="top-center" />'), 'the toaster is mounted for the rest of the app')

const vercel = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8')) as {
    headers: { headers: { key: string; value: string }[] }[]
}
const csp = vercel.headers[0]?.headers.find((header) => header.key === 'Content-Security-Policy')?.value ?? ''
assert(csp.includes("style-src 'self' 'unsafe-inline'"), 'CSP allows the inline styles the toaster injects')

const actions = readFileSync(join(root, 'src/app/auth/actions.ts'), 'utf8')
assert(actions.includes('resetPasswordForEmail'), 'reset uses the auth reset email API')
assert(actions.includes('/auth/callback?next=/update-password'), 'the reset link returns through the auth callback')
assert(actions.includes('requestOrigin()'), 'the reset link uses the request origin')
assert(actions.includes('messageForPasswordReset'), 'reset responses go through the neutral message helper')
assert(actions.includes('updatePasswordInputError'), 'update password validates before calling auth')
assert(actions.includes('updateUser({ password:'), 'update password sets the auth password')
assert(actions.includes("messageForAuthError(error, 'update')"), 'update password maps auth errors')
assert(actions.includes('PASSWORD_RESET_SESSION_EXPIRED'), 'update password rejects a missing session')
assert(actions.includes("redirect('/dashboard')"), 'a new password returns to the dashboard')
assert(PASSWORD_RESET_SESSION_EXPIRED.includes('no longer valid'), 'the expired reset copy asks for a new link')

const callback = readFileSync(join(root, 'src/app/auth/callback/route.ts'), 'utf8')
assert(callback.includes('safeNextPath(searchParams.get(\'next\'))'), 'the auth callback uses the safe next helper')
assert(callback.includes('exchangeCodeForSession'), 'the auth callback still exchanges the code')

const middleware = readFileSync(join(root, 'src/lib/supabase/middleware.ts'), 'utf8')
assert(middleware.includes('isPublicSignInPath(pathname)'), 'signed-in redirects use the public sign-in helper')
assert(!middleware.includes("pathname === '/update-password'"), 'middleware does not redirect /update-password')
assert(!middleware.includes("pathname === '/reset-password'"), 'middleware does not redirect /reset-password')

const resetPage = readFileSync(join(root, 'src/app/reset-password/reset-password-form.tsx'), 'utf8')
assert(resetPage.includes('requestPasswordReset'), 'the reset page calls the reset action')
assert(resetPage.includes('border-red-200'), 'reset errors use the red error box')
assert(resetPage.includes('border-green-200'), 'the reset page can show the neutral confirmation')

const updatePage = readFileSync(join(root, 'src/app/update-password/page.tsx'), 'utf8')
const updateForm = readFileSync(join(root, 'src/app/update-password/update-password-form.tsx'), 'utf8')
assert(updatePage.includes('getUser()'), 'update password checks for a session')
assert(updatePage.includes('UpdatePasswordSignedOut'), 'a missing session has its own message')
assert(updateForm.includes('href="/reset-password"'), 'a missing session links back to request a new link')
assert(updateForm.includes('name="confirmPassword"'), 'update password asks the visitor to confirm')
assert(updateForm.includes('PASSWORD_RULES.hint'), 'update password shows the signup password rules')
assert(updateForm.includes('border-red-200'), 'update password shows errors inline')

const skill = readFileSync(join(root, '.agents/skills/testing-nextgen-vault/SKILL.md'), 'utf8')
assert(skill.includes('/reset-password'), 'the testing skill lists the reset password page')
assert(skill.includes('/update-password'), 'the testing skill lists the update password page')

if (failed > 0) {
    console.error(`${failed} failed`)
    process.exit(1)
}
console.log('All auth tests passed')
