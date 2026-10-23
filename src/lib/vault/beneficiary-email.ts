import { accessSentence, type BeneficiaryAccessMode } from './beneficiary-access'
import { escapeHtml } from './html'

export function beneficiaryInviteHtml(input: {
    name: string
    inviteLink: string
    accessMode: BeneficiaryAccessMode
    productName: string
}): string {
    const safeName = escapeHtml(input.name)
    const safeLink = escapeHtml(input.inviteLink)
    const safeProduct = escapeHtml(input.productName)
    const safeSentence = escapeHtml(accessSentence(input.accessMode, input.name))
    return `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eaeaea; border-radius: 10px;">
              <h1 style="color: #333; text-align: center;">Welcome to ${safeProduct}</h1>
              <p style="color: #555; font-size: 16px; line-height: 1.5;">Hello <strong>${safeName}</strong>,</p>
              <p style="color: #555; font-size: 16px; line-height: 1.5;">You have been designated as a beneficiary in a ${safeProduct}.</p>
              <p style="color: #555; font-size: 16px; line-height: 1.5;">${safeSentence}</p>
              <p style="color: #555; font-size: 16px; line-height: 1.5;">This invitation works once, and only for this email address. It expires after 7 days.</p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${safeLink}" style="display: inline-block; background-color: #000; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Accept invitation</a>
              </div>
              <p style="margin-top: 24px; color: #999; font-size: 14px; text-align: center;">If you didn't expect this invitation, you can safely ignore this email.</p>
            </div>
          `
}
