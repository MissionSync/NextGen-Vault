import type { Metadata } from 'next'
import { LegalDocument, LegalSection } from '@/components/legal-document'
import { PRODUCT_NAME } from '@/lib/product'

export const metadata: Metadata = { title: 'Privacy Policy' }

export default function PrivacyPage() {
    return (
        <LegalDocument title="Privacy Policy">
            <p>
                Template for legal review. This draft describes how Poietes LLC (&quot;we&quot;) handles information
                when you use {PRODUCT_NAME} at nextgen-vault.com. Poietes LLC
                (<a className="underline" href="https://poietes.org">https://poietes.org</a>) is the owner of the
                service. Counsel should confirm this draft before it is treated as a binding policy.
            </p>
            <LegalSection title="Information we collect">
                <ul className="list-disc space-y-1 pl-6">
                    <li>Account information you give us, such as your name and email address.</li>
                    <li>Files, passwords, and other content you store in your vault.</li>
                    <li>Beneficiary names and email addresses you enter.</li>
                    <li>Billing details processed by Stripe. We do not store full card numbers.</li>
                    <li>Activity records and technical data the application writes so it can run and so access can be audited.</li>
                </ul>
            </LegalSection>
            <LegalSection title="How content is protected">
                <p>
                    Each file is encrypted on the server with AES-256-GCM under its own data key. That data key is
                    wrapped with a server master key before it is stored. Passwords are encrypted on the server with
                    the same master key. Keys are not sent to the browser. This is not a zero-knowledge service and
                    not client-side encryption. Anyone who can read the master key and the stored ciphertext can decrypt
                    the content. That includes the application servers and operators of Poietes LLC who can access that key.
                </p>
            </LegalSection>
            <LegalSection title="How we use information">
                <p>
                    We use information to provide the service, process payments, send account and beneficiary-invitation
                    email, and keep the service secure. Check-in email and automatic release of a vault are coming soon
                    and are not sent today. We do not sell personal information. Counsel should confirm this statement
                    against applicable privacy law before publication.
                </p>
            </LegalSection>
            <LegalSection title="Service providers">
                <p>
                    The application is built to use Supabase for the database, authentication, and private file storage;
                    Stripe for payments; Proton Mail for email; and Vercel for hosting. Counsel should confirm the published
                    list against the providers actually under contract.
                </p>
            </LegalSection>
            <LegalSection title="Retention and deletion">
                <p>
                    Account content stays until you delete it or ask us to delete the account, except where we must keep
                    a record to operate the service or meet a legal duty. A specific retention schedule is for counsel
                    to set before this template is published.
                </p>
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
