import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { logActivity } from '@/lib/activity';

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
            console.error('Invite API: No authenticated user');
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const { beneficiaryId } = await request.json();

        if (!beneficiaryId) {
            return NextResponse.json({ error: 'Beneficiary ID is required' }, { status: 400 });
        }

        // Fetch beneficiary details
        const { data: beneficiary, error: fetchError } = await supabase
            .from('beneficiaries')
            .select('*')
            .eq('id', beneficiaryId)
            .eq('user_id', user.id)
            .single();

        if (fetchError || !beneficiary) {
            console.error('Invite API: Beneficiary not found', fetchError);
            return NextResponse.json({ error: 'Beneficiary not found' }, { status: 404 });
        }

        // Check if RESEND_API_KEY is configured
        if (!process.env.RESEND_API_KEY) {
            console.error('Invite API: RESEND_API_KEY not configured');
            return NextResponse.json({ error: 'Email service not configured' }, { status: 500 });
        }

        // Send email
        const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
        // Use a simple invite path instead of exposing email in URL
        const inviteLink = `${appUrl}/signup?invite=${beneficiaryId}`;

        const sender = 'Legacy Vault <onboarding@resend.dev>';

        // In development with free Resend tier, only send to verified email
        // For testing, you can either:
        // 1. Use your own email as beneficiary
        // 2. Skip email sending (just update DB)
        // 3. Verify a domain at resend.com/domains

        const isDevelopment = process.env.NODE_ENV === 'development';
        const verifiedEmail = process.env.RESEND_VERIFIED_EMAIL || '';

        let emailSent = false;
        let emailData = null;

        // Only send email if recipient is verified email OR in production with verified domain
        const resend = getResendClient();
        if (resend && (!isDevelopment || beneficiary.email === verifiedEmail)) {
            const { data: resendData, error: emailError } = await resend.emails.send({
                from: sender,
                to: beneficiary.email,
                subject: 'You have been added as a beneficiary',
                html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eaeaea; border-radius: 10px;">
              <h1 style="color: #333; text-align: center;">Welcome to Legacy Vault</h1>
              <p style="color: #555; font-size: 16px; line-height: 1.5;">Hello <strong>${beneficiary.name}</strong>,</p>
              <p style="color: #555; font-size: 16px; line-height: 1.5;">You have been designated as a beneficiary in a Legacy Vault.</p>
              <p style="color: #555; font-size: 16px; line-height: 1.5;">This means you have been granted access to important files and information that will be passed on to you.</p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="${inviteLink}" style="display: inline-block; background-color: #000; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">Access Vault</a>
              </div>
              <p style="margin-top: 24px; color: #999; font-size: 14px; text-align: center;">If you didn't expect this invitation, you can safely ignore this email.</p>
            </div>
          `,
            });

            if (emailError) {
                console.error('Invite API: Error sending email:', emailError);

                // In development, if email fails due to Resend restrictions, continue anyway
                if (isDevelopment) {
                    console.warn('Invite API: Email not sent (development mode with unverified recipient). Invitation link:', inviteLink);
                } else {
                    console.error('Invite API: Email send error details:', emailError.message);
                return NextResponse.json({ error: 'Failed to send invitation email' }, { status: 500 });
                }
            } else {
                emailSent = true;
                emailData = resendData;
                console.log('Invite API: Successfully sent invitation email to', beneficiary.email);
            }
        } else {
            console.warn('Invite API: Skipping email send in development mode for unverified email:', beneficiary.email);
            console.log('Invite API: Invitation link (copy to share manually):', inviteLink);
        }

        // Update beneficiary status
        const { error: updateError } = await supabase
            .from('beneficiaries')
            .update({
                invited_at: new Date().toISOString()
            })
            .eq('id', beneficiaryId)
            .eq('user_id', user.id);

        if (updateError) {
            console.error('Invite API: Error updating beneficiary:', updateError);
        }

        // Log activity
        await logActivity('invite', 'beneficiary', beneficiaryId, {
            name: beneficiary.name,
            email: beneficiary.email,
            emailSent
        }, supabase);

        console.log('Invite API: Invitation processed for', beneficiary.email);
        return NextResponse.json({
            success: true,
            emailSent,
            emailId: emailData?.id,
            inviteLink: isDevelopment ? inviteLink : undefined,
            message: emailSent
                ? 'Invitation email sent successfully'
                : 'Invitation created (email skipped in development - see console for link)'
        });
    } catch (error) {
        console.error('Invite API: Unexpected error:', error);
        return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
    }
}
