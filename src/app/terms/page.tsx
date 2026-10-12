import Link from 'next/link'

export const metadata = { title: 'Terms of Service | Legacy Vault' }

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16 text-sm leading-relaxed">
      <h1 className="text-3xl font-bold tracking-tight">Terms of Service</h1>
      <p className="mt-2 text-muted-foreground">Last updated: [DATE]</p>
      <p className="mt-6">
        These terms govern your use of Legacy Vault, provided by [LEGAL ENTITY NAME]. By creating an account you
        agree to them. This is a template and has not yet been reviewed by a lawyer.
      </p>
      <h2 className="mt-8 text-xl font-semibold">Your account</h2>
      <p className="mt-2">You are responsible for keeping your login credentials secure and for the content you store.</p>
      <h2 className="mt-8 text-xl font-semibold">Acceptable use</h2>
      <p className="mt-2">Do not store unlawful content or use the service to harm others or interfere with its operation.</p>
      <h2 className="mt-8 text-xl font-semibold">Beneficiary features</h2>
      <p className="mt-2">Legacy release features are provided as described in the app. Do not rely on Legacy Vault as your only estate-planning tool or as a substitute for legal advice.</p>
      <h2 className="mt-8 text-xl font-semibold">Paid plans</h2>
      <p className="mt-2">Paid plans are billed through Stripe. Plan details are shown in your account. [REFUND AND CANCELLATION POLICY]</p>
      <h2 className="mt-8 text-xl font-semibold">Disclaimers and liability</h2>
      <p className="mt-2">The service is provided &quot;as is&quot;. To the extent permitted by law, our liability is limited to [LIMIT].</p>
      <h2 className="mt-8 text-xl font-semibold">Governing law</h2>
      <p className="mt-2">[JURISDICTION]</p>
      <h2 className="mt-8 text-xl font-semibold">Contact</h2>
      <p className="mt-2">[CONTACT EMAIL]</p>
      <p className="mt-10"><Link href="/" className="underline">Back to home</Link></p>
    </main>
  )
}
