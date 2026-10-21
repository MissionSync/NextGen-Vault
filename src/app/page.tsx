import Link from 'next/link'
import {
  FolderLock,
  Shield,
  Users,
  FileText,
  Key,
  Lock,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Heart,
  Clock,
  Upload,
  UserPlus,
  Settings,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

export default function Home() {
  return (
    <div className="min-h-screen bg-white dark:bg-gray-950">
      {/* Navigation */}
      <nav className="sticky top-0 z-50 border-b bg-white/80 backdrop-blur-md dark:bg-gray-950/80">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <FolderLock className="h-5 w-5" />
            </div>
            <span className="text-lg font-semibold tracking-tight">Legacy Vault</span>
          </Link>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" asChild>
              <Link href="/login">Log in</Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/signup">Get Started</Link>
            </Button>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10">
          <div className="absolute inset-0 bg-gradient-to-b from-gray-50 to-white dark:from-gray-900 dark:to-gray-950" />
          <div className="absolute left-1/2 top-0 -z-10 h-[600px] w-[600px] -translate-x-1/2 rounded-full bg-gray-200/40 blur-3xl dark:bg-gray-800/20" />
        </div>
        <div className="mx-auto max-w-6xl px-6 pb-24 pt-20 md:pb-32 md:pt-28">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border bg-white px-4 py-1.5 text-sm text-muted-foreground shadow-sm dark:bg-gray-900">
              <Lock className="h-3.5 w-3.5" />
              AES-256 Encryption
            </div>
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl">
              Your digital legacy,
              <br />
              <span className="text-muted-foreground">secured forever.</span>
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground">
              Store encrypted documents, preserve precious memories, and ensure
              your loved ones receive what matters most — when it matters most.
            </p>
            <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
              <Button size="lg" className="w-full sm:w-auto" asChild>
                <Link href="/signup">
                  Start Securing Your Legacy
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button variant="outline" size="lg" className="w-full sm:w-auto" asChild>
                <Link href="/login">Sign in to Your Vault</Link>
              </Button>
            </div>
          </div>

          {/* Trust indicators */}
          <div className="mx-auto mt-16 grid max-w-2xl grid-cols-3 gap-8 border-t pt-8">
            <div className="text-center">
              <p className="text-2xl font-bold tracking-tight">256-bit</p>
              <p className="mt-1 text-sm text-muted-foreground">AES-GCM Encryption</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold tracking-tight">Server-side</p>
              <p className="mt-1 text-sm text-muted-foreground">Encrypted at rest</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold tracking-tight">RLS</p>
              <p className="mt-1 text-sm text-muted-foreground">Row-level Security</p>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="border-t bg-gray-50 dark:bg-gray-900">
        <div className="mx-auto max-w-6xl px-6 py-24 md:py-32">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight">
              Everything you need to protect what matters
            </h2>
            <p className="mt-4 text-muted-foreground">
              A complete platform for managing your digital legacy with
              server-side AES-256-GCM encryption.
            </p>
          </div>
          <div className="mt-16 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Shield,
                title: 'Encrypted File Storage',
                description:
                  'Every file is encrypted with AES-256-GCM before it is stored. Encryption keys are not sent to the browser.',
              },
              {
                icon: Users,
                title: 'Beneficiary Management',
                description:
                  'Designate trusted individuals to receive your files. Send invitations and manage access permissions.',
              },
              {
                icon: Heart,
                title: 'Preserve Memories',
                description:
                  'Store photos, videos, and personal messages for your loved ones to cherish.',
              },
              {
                icon: Key,
                title: 'Password Vault',
                description:
                  'Securely store account credentials and important passwords so nothing is lost.',
              },
              {
                icon: Eye,
                title: 'Activity Monitoring',
                description:
                  'Track every action in your vault with detailed activity logs and audit trails.',
              },
              {
                icon: Clock,
                title: 'Legacy Settings',
                description:
                  'Coming soon. You can save a check-in interval and a release delay. Check-in emails and automatic release do not run yet.',
              },
            ].map((feature) => (
              <Card key={feature.title} className="border bg-white dark:bg-gray-950">
                <CardContent className="pt-6">
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-gray-100 dark:bg-gray-800">
                    <feature.icon className="h-5 w-5 text-gray-600 dark:text-gray-400" />
                  </div>
                  <h3 className="text-base font-semibold">{feature.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                    {feature.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-t">
        <div className="mx-auto max-w-6xl px-6 py-24 md:py-32">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight">
              Simple to set up, built to last
            </h2>
            <p className="mt-4 text-muted-foreground">
              Get your digital vault running in three steps.
            </p>
          </div>
          <div className="mx-auto mt-16 grid max-w-4xl gap-12 md:grid-cols-3">
            {[
              {
                step: '01',
                icon: Upload,
                title: 'Upload & Encrypt',
                description:
                  'Upload your documents, photos, and credentials. Everything is encrypted before it is stored.',
              },
              {
                step: '02',
                icon: UserPlus,
                title: 'Add Beneficiaries',
                description:
                  'Invite trusted family members or friends. Control exactly what each person can access.',
              },
              {
                step: '03',
                icon: Settings,
                title: 'Configure Legacy',
                description:
                  'Coming soon. Saving a check-in interval and a release delay does not send email or release access.',
              },
            ].map((item) => (
              <div key={item.step} className="text-center">
                <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full border-2 bg-gray-50 dark:bg-gray-900">
                  <item.icon className="h-6 w-6 text-gray-600 dark:text-gray-400" />
                </div>
                <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                  Step {item.step}
                </span>
                <h3 className="mt-2 text-lg font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Security */}
      <section className="border-t bg-gray-50 dark:bg-gray-900">
        <div className="mx-auto max-w-6xl px-6 py-24 md:py-32">
          <div className="grid items-center gap-12 md:grid-cols-2">
            <div>
              <h2 className="text-3xl font-bold tracking-tight">
                Security you don&apos;t have to think about
              </h2>
              <p className="mt-4 text-muted-foreground leading-relaxed">
                Files and passwords are encrypted before they are stored.
                Access is limited to your account and the people you grant.
              </p>
              <ul className="mt-8 space-y-4">
                {[
                  'AES-GCM 256-bit encryption for files and passwords',
                  'Encryption keys stay on the server and are omitted from API responses',
                  'Row Level Security on every database query',
                  'Private storage buckets with strict RLS policies',
                  'Secure headers and TLS 1.3 enforced',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-green-600 dark:text-green-500" />
                    <span className="text-sm">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex items-center justify-center">
              <div className="relative">
                <div className="absolute -inset-4 rounded-3xl bg-gradient-to-br from-gray-200 to-gray-100 blur-2xl dark:from-gray-800 dark:to-gray-900" />
                <div className="relative rounded-2xl border bg-white p-8 shadow-sm dark:bg-gray-950">
                  <div className="flex flex-col items-center gap-4 text-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gray-100 dark:bg-gray-800">
                      <EyeOff className="h-8 w-8 text-gray-500" />
                    </div>
                    <div>
                      <p className="font-semibold">Encrypted storage</p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        File keys and password secrets are encrypted before they are saved.
                        The browser does not receive key material.
                      </p>
                    </div>
                    <div className="mt-2 w-full space-y-2">
                      {['Document.pdf', 'Family-photo.jpg', 'Passwords.csv'].map((name) => (
                        <div key={name} className="flex items-center gap-3 rounded-lg border px-4 py-2.5">
                          <FileText className="h-4 w-4 text-muted-foreground" />
                          <span className="flex-1 text-left text-sm">{name}</span>
                          <Lock className="h-3.5 w-3.5 text-green-600 dark:text-green-500" />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t">
        <div className="mx-auto max-w-6xl px-6 py-24 md:py-32">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight">
              Start protecting your digital legacy today
            </h2>
            <p className="mt-4 text-muted-foreground">
              Don&apos;t leave your important files, memories, and credentials to
              chance. Set up your secure vault in minutes.
            </p>
            <div className="mt-10">
              <Button size="lg" asChild>
                <Link href="/signup">
                  Create Your Vault
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t bg-gray-50 dark:bg-gray-900">
        <div className="mx-auto max-w-6xl px-6 py-12">
          <div className="flex flex-col items-center justify-between gap-6 md:flex-row">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <FolderLock className="h-4 w-4" />
              </div>
              <span className="text-sm font-semibold">Legacy Vault</span>
            </div>
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <Link href="/privacy" className="hover:underline">Privacy</Link>
              <Link href="/terms" className="hover:underline">Terms</Link>
              <Link href="/security" className="hover:underline">Security</Link>
            </div>
            <p className="text-sm text-muted-foreground">
              &copy; {new Date().getFullYear()} Poietes LLC. Your legacy, secured.
            </p>
          </div>
        </div>
      </footer>
    </div>
  )
}
