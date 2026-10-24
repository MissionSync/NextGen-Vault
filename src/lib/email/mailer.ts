import nodemailer from 'nodemailer'
import type { Transporter } from 'nodemailer'

/** Proton Mail SMTP submission. https://proton.me/support/smtp-submission */
export const DEFAULT_SMTP_HOST = 'smtp.protonmail.ch'
export const DEFAULT_SMTP_PORT = 587

export type MailerEnv = {
    SMTP_HOST?: string
    SMTP_PORT?: string
    SMTP_USER?: string
    SMTP_PASSWORD?: string
    VAULT_EMAIL_FROM?: string
    [name: string]: string | undefined
}

export type MailerConfig = {
    host: string
    port: number
    secure: boolean
    requireTLS: boolean
    user: string
    from: string
}

export type OutboundMail = {
    to: string
    subject: string
    html: string
    text?: string
    replyTo?: string
}

export type SendMailResult =
    | { ok: true; messageId: string }
    | { ok: false; reason: 'not_configured' | 'send_failed' }

function trimmed(value: string | undefined): string {
    return value?.trim() ?? ''
}

function portNumber(value: string | undefined): number | null {
    const text = trimmed(value)
    if (!text) return DEFAULT_SMTP_PORT
    const port = Number(text)
    if (!Number.isInteger(port) || port < 1 || port > 65535) return null
    return port
}

/** Names of settings that are missing or invalid. Values are never included. */
export function mailerProblems(env: MailerEnv): string[] {
    const problems: string[] = []
    if (!trimmed(env.SMTP_USER)) problems.push('SMTP_USER')
    if (!trimmed(env.SMTP_PASSWORD)) problems.push('SMTP_PASSWORD')
    if (!trimmed(env.VAULT_EMAIL_FROM)) problems.push('VAULT_EMAIL_FROM')
    if (trimmed(env.SMTP_PORT) && portNumber(env.SMTP_PORT) === null) problems.push('SMTP_PORT')
    return problems
}

/**
 * SMTP settings for Proton submission.
 * Port 587 (the default) uses STARTTLS. Port 465 uses implicit TLS.
 * The password stays out of this object so a logged config cannot reveal it.
 */
export function readMailerConfig(env: MailerEnv): MailerConfig | null {
    const user = trimmed(env.SMTP_USER)
    const password = trimmed(env.SMTP_PASSWORD)
    const from = trimmed(env.VAULT_EMAIL_FROM)
    const port = portNumber(env.SMTP_PORT)
    if (!user || !password || !from || port === null) return null
    const secure = port === 465
    return {
        host: trimmed(env.SMTP_HOST) || DEFAULT_SMTP_HOST,
        port,
        secure,
        requireTLS: !secure,
        user,
        from,
    }
}

function redact(message: string, secret: string): string {
    if (!secret) return message
    return message.split(secret).join('[redacted]')
}

function failureText(error: unknown): string {
    return error instanceof Error ? error.message : 'unknown SMTP error'
}

export async function sendMail(message: OutboundMail, env: MailerEnv = process.env): Promise<SendMailResult> {
    const config = readMailerConfig(env)
    if (!config) {
        const problems = mailerProblems(env)
        const detail = problems.length ? ` (missing or invalid: ${problems.join(', ')})` : ''
        console.error(`SMTP is not configured${detail}. Vault email was not sent.`)
        return { ok: false, reason: 'not_configured' }
    }

    const password = trimmed(env.SMTP_PASSWORD)
    let transport: Transporter | null = null
    try {
        transport = nodemailer.createTransport({
            host: config.host,
            port: config.port,
            secure: config.secure,
            requireTLS: config.requireTLS,
            auth: {
                user: config.user,
                pass: password,
            },
        })
        const info = await transport.sendMail({
            from: config.from,
            to: message.to,
            subject: message.subject,
            html: message.html,
            ...(message.text !== undefined ? { text: message.text } : {}),
            ...(message.replyTo ? { replyTo: message.replyTo } : {}),
        })
        return { ok: true, messageId: info.messageId }
    } catch (error) {
        console.error(`SMTP send failed: ${redact(failureText(error), password)}`)
        return { ok: false, reason: 'send_failed' }
    } finally {
        transport?.close()
    }
}
