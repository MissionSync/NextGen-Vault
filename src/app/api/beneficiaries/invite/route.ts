import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import { sendMail } from '@/lib/email/mailer';
import { logActivity } from '@/lib/vault/activity-log';
import { assertInviteAcknowledged, isBeneficiaryAccessMode } from '@/lib/vault/beneficiary-access';
import { beneficiaryInviteHtml } from '@/lib/vault/beneficiary-email';
import { emailBrandForOwner } from '@/lib/firms/branding';
import { issueBeneficiaryInvite } from '@/lib/vault/invites';
import { PRODUCT_NAME } from '@/lib/product';
import { isUuid } from '@/lib/vault/policy';

export async function POST(request: Request) {
    try {
        const supabase = await createClient();
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const body = await request.json();
        const beneficiaryId = body?.beneficiaryId;
        if (!isUuid(beneficiaryId)) {
            return NextResponse.json({ error: 'Beneficiary ID is required' }, { status: 400 });
        }
        try {
            assertInviteAcknowledged(body?.acknowledgedAccess);
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Confirm how this person gets access before sending the invitation';
            return NextResponse.json({ error: message }, { status: 400 });
        }
        if (!isBeneficiaryAccessMode(body?.accessMode)) {
            return NextResponse.json({ error: 'Choose when this person can open the vault' }, { status: 400 });
        }

        const { data: updated, error: modeError } = await supabase
            .from('beneficiaries')
            .update({ access_mode: body.accessMode })
            .eq('id', beneficiaryId)
            .eq('user_id', user.id)
            .eq('status', 'pending')
            .select('id');
        if (modeError || !updated?.length) {
            return NextResponse.json({ error: 'Beneficiary not found' }, { status: 404 });
        }

        const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
        let invitation: { name: string; email: string; inviteLink: string; accessMode: 'immediate' | 'on_release' };
        try {
            invitation = await issueBeneficiaryInvite(supabase, user.id, beneficiaryId, appUrl);
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Beneficiary not found';
            const status = message === 'Beneficiary not found' ? 404 : 400;
            return NextResponse.json({ error: message }, { status });
        }

        const isDevelopment = process.env.NODE_ENV === 'development';

        let emailSent = false;
        let emailId: string | undefined;

        const brand = await emailBrandForOwner(supabase, user.id);
        const sent = await sendMail({
            to: invitation.email,
            replyTo: brand.replyTo || undefined,
            subject: brand.name === PRODUCT_NAME
                ? 'You have been added as a beneficiary'
                : `${brand.name} — you have been added as a beneficiary`,
            html: beneficiaryInviteHtml({
                name: invitation.name,
                inviteLink: invitation.inviteLink,
                accessMode: invitation.accessMode,
                productName: brand.name,
            }),
        });

        if (!sent.ok) {
            if (!isDevelopment) {
                return NextResponse.json(
                    { error: sent.reason === 'not_configured' ? 'Email service not configured' : 'Failed to send invitation email' },
                    { status: 500 },
                );
            }
        } else {
            emailSent = true;
            emailId = sent.messageId;
        }

        await logActivity(supabase, user.id, 'invite', 'beneficiary', beneficiaryId, {
            name: invitation.name,
            email: invitation.email,
            emailSent,
            accessMode: invitation.accessMode,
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
