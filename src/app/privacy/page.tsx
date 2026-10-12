import Link from 'next/link'

export const metadata = { title: 'Privacy Policy | Legacy Vault' }

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16 text-sm leading-relaxed">
      <h1 className="text-3xl font-bold tracking-tight">Privacy Policy</h1>
      <p className="mt-2 text-muted-foreground">Last updated: [DATE]</p>
      <p className="mt-6">
        This policy explains how [LEGAL ENTITY NAME] (&quot;we&quot;) collects and uses information when you use
        Legacy Vault at nextgen-vault.com. This is a template and has not yet been reviewed by a lawyer.
      </p>
      <h2 className="mt-8 text-xl font-semibold">Information we collect</h2>
      <ul className="mt-2 list-disc pl-6 space-y-1">
        <li>Account information, such as your name and email address.</li>
        <li>Files, passwords, and other content you store in your vault.</li>
        <li>Beneficiary contact details you provide.</li>
        <li>Billing information, processed by our payment provider (Stripe). We do not store full card numbers.</li>
        <li>Activity logs and basic technical data needed to run and secure the service.</li>
      </ul>
      <h2 className="mt-8 text-xl font-semibold">How your content is protected</h2>
      <p className="mt-2">
        Files and stored passwords are encrypted with AES-256-GCM on our servers before they are saved.
        Encryption keys are managed on the server and are not sent to your browser. Because keys are held
        server-side, this is not a zero-knowledge service.
      </p>
      <h2 className="mt-8 text-xl font-semibold">How we use information</h2>
      <p className="mt-2">To provide the service, process payments, send account and beneficiary emails, keep the service secure, and comply with law. We do not sell your personal information.</p>
      <h2 className="mt-8 text-xl font-semibold">Service providers</h2>
      <p className="mt-2">We use providers such as Supabase (hosting and database), Stripe (payments), Resend (email), and Vercel (hosting). [CONFIRM LIST]</p>
      <h2 className="mt-8 text-xl font-semibold">Retention and deletion</h2>
      <p className="mt-2">[DESCRIBE RETENTION PERIOD]. You may request deletion of your account and data by contacting us.</p>
      <h2 className="mt-8 text-xl font-semibold">Contact</h2>
      <p className="mt-2">[CONTACT EMAIL]</p>
      <p className="mt-10"><Link href="/" className="underline">Back to home</Link></p>
    </main>
  )
}
