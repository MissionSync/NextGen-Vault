import { escapeHtml } from '@/lib/vault/html'

export function firmInviteHtml(input: { firmName: string; clientName: string; inviteLink: string }): string {
    const firm = escapeHtml(input.firmName)
    const name = escapeHtml(input.clientName)
    const link = escapeHtml(input.inviteLink)
    return `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eaeaea; border-radius: 10px;">
          <h1 style="color: #333; text-align: center;">${firm}</h1>
          <p style="color: #555; font-size: 16px; line-height: 1.5;">Hello <strong>${name}</strong>,</p>
          <p style="color: #555; font-size: 16px; line-height: 1.5;">${firm} invited you to a private vault for your estate documents.</p>
          <p style="color: #555; font-size: 16px; line-height: 1.5;">This invitation works once, only for this email address, and expires after 7 days. The firm cannot read what you store.</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${link}" style="display: inline-block; background-color: #000; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Create your vault</a>
          </div>
        </div>
    `
}
