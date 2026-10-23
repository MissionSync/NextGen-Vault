import type { Metadata } from 'next'
import { LegalDocument, LegalSection } from '@/components/legal-document'
import { PRODUCT_NAME } from '@/lib/product'

export const metadata: Metadata = { title: 'Terms of Service' }

export default function TermsPage() {
    return (
        <LegalDocument title="Terms of Service">
            <p>
                Template for legal review. These draft terms describe use of {PRODUCT_NAME}, provided by Poietes LLC
                (<a className="underline" href="https://poietes.org">https://poietes.org</a>). They are not legal
                advice and are not in effect as binding terms until counsel reviews them.
            </p>
            <LegalSection title="Your account">
                <p>You are responsible for your login credentials and for the content you store and share.</p>
            </LegalSection>
            <LegalSection title="Acceptable use">
                <p>Do not store unlawful content, try to break into another vault, or interfere with the service.</p>
            </LegalSection>
            <LegalSection title="Beneficiary features">
                <p>
                    You can invite a beneficiary and save release preferences. Automatic check-in email and automatic
                    release of vault access are coming soon. Saving those preferences does not send check-in email and
                    does not grant access. Do not rely on {PRODUCT_NAME} as your only estate-planning tool or as a
                    substitute for legal advice.
                </p>
            </LegalSection>
            <LegalSection title="Paid plans">
                <p>
                    Paid plans are billed through Stripe. The price and storage limit shown in your account are the
                    ones the application currently offers. Refunds, cancellation, and taxes are for counsel to set
                    before this template is published. This page does not change those prices.
                </p>
            </LegalSection>
            <LegalSection title="Disclaimers">
                <p>
                    The service is provided as available. To the extent the law allows, Poietes LLC disclaims implied
                    warranties. A liability cap, and any exceptions the law requires, are for counsel to write before
                    this template is published.
                </p>
            </LegalSection>
            <LegalSection title="Governing law">
                <p>The governing law and venue are for counsel to choose before this template is published.</p>
            </LegalSection>
            <LegalSection title="Contact">
                <p>
                    Poietes LLC, <a className="underline" href="https://poietes.org">https://poietes.org</a>.
                    Email <a className="underline" href="mailto:support@nextgen-vault.com">support@nextgen-vault.com</a>.
                </p>
            </LegalSection>
        </LegalDocument>
    )
}
