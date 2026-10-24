import nodemailer from 'nodemailer'
import type { SendMailOptions, Transporter } from 'nodemailer'
import type { SMTPTransportOptions } from 'nodemailer/lib/smtp-transport'
import { readMailerConfig, sendMail } from './mailer'

let failed = 0

function assert(condition: unknown, message: string) {
    if (!condition) {
        failed += 1
        console.error(`FAIL ${message}`)
    } else {
        console.log(`ok ${message}`)
    }
}

type Recorded = { options: SMTPTransportOptions; mail: SendMailOptions }

const recorded: Recorded[] = []
let closed = 0
let failSend = false
const originalCreateTransport = nodemailer.createTransport
const originalError = console.error
const logged: string[] = []

nodemailer.createTransport = ((options: SMTPTransportOptions) => {
    return {
        sendMail: async (mail: SendMailOptions) => {
            recorded.push({ options, mail })
            if (failSend) throw new Error(`535 authentication failed for ${options.auth?.pass}`)
            return { messageId: '<queued@proton>' }
        },
        close() {
            closed += 1
        },
    } as Transporter
}) as typeof nodemailer.createTransport

console.error = (...args: unknown[]) => {
    logged.push(args.map((arg) => String(arg)).join(' '))
}

const password = 'smtp-token-do-not-log'
const baseEnv = {
    SMTP_USER: 'notify@example.com',
    SMTP_PASSWORD: password,
    VAULT_EMAIL_FROM: 'NextGen Vault <notify@example.com>',
}

async function main() {
    const defaults = readMailerConfig(baseEnv)
    assert(defaults?.host === 'smtp.protonmail.ch', 'host defaults to smtp.protonmail.ch')
    assert(defaults?.port === 587, 'port defaults to 587')
    assert(defaults?.secure === false, 'port 587 is STARTTLS, not implicit TLS')
    assert(defaults?.requireTLS === true, 'port 587 requires STARTTLS')
    assert(defaults?.from === 'NextGen Vault <notify@example.com>', 'From is VAULT_EMAIL_FROM')
    assert(!JSON.stringify(defaults).includes(password), 'mailer config does not carry the SMTP token')

    const implicit = readMailerConfig({ ...baseEnv, SMTP_HOST: 'smtp.example.test', SMTP_PORT: '465' })
    assert(implicit?.host === 'smtp.example.test', 'SMTP_HOST overrides the Proton host')
    assert(implicit?.port === 465 && implicit.secure === true && implicit.requireTLS === false, 'port 465 uses implicit TLS')

    assert(readMailerConfig({ ...baseEnv, SMTP_PORT: ' 587 ' })?.port === 587, 'a padded port is accepted')
    assert(readMailerConfig({ ...baseEnv, SMTP_USER: '  notify@example.com  ' })?.user === 'notify@example.com', 'the SMTP user is trimmed')
    assert(readMailerConfig({ ...baseEnv, SMTP_PASSWORD: '   ' }) === null, 'a blank SMTP token is not configured')
    assert(readMailerConfig({ ...baseEnv, VAULT_EMAIL_FROM: '' }) === null, 'a blank From address is not configured')
    assert(readMailerConfig({ ...baseEnv, SMTP_PORT: 'nope' }) === null, 'a non-numeric port is not configured')
    assert(readMailerConfig({}) === null, 'missing SMTP settings are not configured')

    const sent = await sendMail(
        {
            to: 'ada@example.com',
            subject: 'Hello',
            html: '<p>Hi</p>',
            text: 'Hi',
            replyTo: 'support@example.com',
        },
        baseEnv,
    )
    assert(sent.ok && sent.messageId === '<queued@proton>', 'a configured send returns the message id')
    assert(recorded.length === 1, 'nodemailer createTransport is used once for a send')
    const options = recorded[0]?.options
    assert(options?.host === 'smtp.protonmail.ch' && options.port === 587, 'the transport uses the Proton submission defaults')
    assert(options?.secure === false && options.requireTLS === true, 'the transport asks for STARTTLS on 587')
    assert(options?.auth?.user === 'notify@example.com' && options.auth.pass === password, 'the transport authenticates with the Proton address and token')
    const mail = recorded[0]?.mail
    assert(mail?.from === 'NextGen Vault <notify@example.com>', 'the From header is VAULT_EMAIL_FROM')
    assert(mail?.to === 'ada@example.com' && mail.subject === 'Hello', 'recipient and subject are forwarded')
    assert(mail?.html === '<p>Hi</p>' && mail.text === 'Hi', 'html and text bodies are forwarded')
    assert(mail?.replyTo === 'support@example.com', 'reply-to is forwarded')
    assert(closed === 1, 'the transport is closed after a send')

    const htmlOnly = await sendMail({ to: 'ada@example.com', subject: 'Hello', html: '<p>Hi</p>' }, baseEnv)
    assert(htmlOnly.ok, 'html-only mail still sends')
    assert(!('text' in (recorded[1]?.mail ?? {})), 'a missing text body is not invented')
    assert(!('replyTo' in (recorded[1]?.mail ?? {})), 'a missing reply-to is left unset')

    const beforeFailure = recorded.length
    failSend = true
    const failedSend = await sendMail({ to: 'ada@example.com', subject: 'Hello', html: '<p>Hi</p>' }, baseEnv)
    failSend = false
    assert(!failedSend.ok && failedSend.reason === 'send_failed', 'an SMTP rejection fails the send')
    assert(recorded.length === beforeFailure + 1, 'a rejected send still went through nodemailer')
    const failureLog = logged[logged.length - 1] ?? ''
    assert(failureLog.includes('SMTP send failed'), 'a rejected send is logged')
    assert(failureLog.includes('[redacted]'), 'the SMTP token is redacted in the error log')
    assert(!failureLog.includes(password), 'the SMTP token is not written to the log')

    const callsBeforeSkip = recorded.length
    const skipped = await sendMail(
        { to: 'ada@example.com', subject: 'Hello', html: '<p>Hi</p>' },
        { SMTP_PASSWORD: password, VAULT_EMAIL_FROM: 'NextGen Vault <notify@example.com>' },
    )
    assert(!skipped.ok && skipped.reason === 'not_configured', 'missing SMTP_USER fails closed')
    assert(recorded.length === callsBeforeSkip, 'unconfigured mail does not open an SMTP connection')
    const skipLog = logged[logged.length - 1] ?? ''
    assert(skipLog.includes('SMTP is not configured') && skipLog.includes('SMTP_USER'), 'the missing setting is named in the log')
    assert(!skipLog.includes(password), 'an unconfigured send does not log the SMTP token')

    const badPort = await sendMail(
        { to: 'ada@example.com', subject: 'Hello', html: '<p>Hi</p>' },
        { ...baseEnv, SMTP_PORT: '70000' },
    )
    assert(!badPort.ok && badPort.reason === 'not_configured', 'an invalid port fails closed')
    assert((logged[logged.length - 1] ?? '').includes('SMTP_PORT'), 'an invalid port is named in the log')
    assert(!(logged[logged.length - 1] ?? '').includes(password), 'an invalid port log does not include the SMTP token')
}

main().catch((error: unknown) => {
    failed += 1
    originalError(error)
}).finally(() => {
    nodemailer.createTransport = originalCreateTransport
    console.error = originalError
    if (failed) process.exit(1)
})
