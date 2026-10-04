import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { logActivity } from '@/lib/vault/activity-log';
import { issueBeneficiaryInvite } from '@/lib/vault/invites';
import { escapeHtml } from '@/lib/vault/html';

function getResendClient() {
    const key = process.env.RESEND_API_KEY;
    if (!key) return null;
    return new Resend(key);
}

export async function POST(request: Request) {
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { beneficiaryId } = await request.json();
        if (!beneficiaryId) {
            return NextResponse.json({ error: 'Beneficiary ID is required' }, { status: 400 });
        }

        const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
        let invitation: { name: string; email: string; inviteLink: string };
        try {
            invitation = await issueBeneficiaryInvite(supabase, user.id, beneficiaryId, appUrl);
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Beneficiary not found';
            const status = message === 'Beneficiary not found' ? 404 : 400;
            return NextResponse.json({ error: message }, { status });
        }

        const safeName = escapeHtml(invitation.name);
        const safeLink = escapeHtml(invitation.inviteLink);
        const isDevelopment = process.env.NODE_ENV === 'development';
        const verifiedEmail = process.env.RESEND_VERIFIED_EMAIL || '';
        const resend = getResendClient();

        let emailSent = false;
        let emailId: string | undefined;

        if (resend && (!isDevelopment || invitation.email === verifiedEmail)) {
            const { data: resendData, error: emailError } = await resend.emails.send({
                from: 'Legacy Vault <onboarding@resend.dev>',
                to: invitation.email,
                subject: 'You have been added as a beneficiary',
                html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eaeaea; border-radius: 10px;">
              <h1 style="color: #333; text-align: center;">Welcome to Legacy Vault</h1>
              <p style="color: #555; font-size: 16px; line-height: 1.5;">Hello <strong>${safeName}</strong>,</p>
              <p style="color: #555; font-size: 16px; line-height: 1.5;">You have been designated as a beneficiary in a Legacy Vault.</p>
              <p style="color: #555; font-size: 16px; line-height: 1.5;">This invitation works once, and only for this email address.</p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${safeLink}" style="display: inline-block; background-color: #000; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Access Vault</a>
              </div>
              <p style="margin-top: 24px; color: #999; font-size: 14px; text-align: center;">If you didn't expect this invitation, you can safely ignore this email.</p>
            </div>
          `,
            });

            if (emailError) {
                if (!isDevelopment) {
                    return NextResponse.json({ error: 'Failed to send invitation email' }, { status: 500 });
                }
            } else {
                emailSent = true;
                emailId = resendData?.id;
            }
        } else if (!isDevelopment) {
            return NextResponse.json({ error: 'Email service not configured' }, { status: 500 });
        }

        await logActivity(supabase, user.id, 'invite', 'beneficiary', beneficiaryId, {
            name: invitation.name,
            email: invitation.email,
            emailSent,
        });

        return NextResponse.json({
            success: true,
            emailSent,
            emailId,
            inviteLink: isDevelopment ? invitation.inviteLink : undefined,
            message: emailSent
                ? 'Invitation email sent successfully'
                : 'Invitation created (email skipped in development)',
        });
    } catch (error) {
        console.error('Invite API: Unexpected error:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
