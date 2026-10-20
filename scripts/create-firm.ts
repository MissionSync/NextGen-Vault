/**
 * Admin-only provisioning for a pilot firm and its owner.
 * There is no self-serve firm signup.
 *
 * Usage:
 *   npx tsx scripts/create-firm.ts --name "Smith Law" --slug smith-law --owner-email owner@example.com
 *
 * Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the environment.
 * This script never prints those values.
 */
import { createClient } from '@supabase/supabase-js'

function arg(name: string): string | undefined {
    const index = process.argv.indexOf(`--${name}`)
    if (index === -1) return undefined
    return process.argv[index + 1]
}

function fail(message: string): never {
    console.error(message)
    process.exit(1)
}

async function main() {
    const name = arg('name')?.trim()
    const slug = arg('slug')?.trim().toLowerCase()
    const ownerEmail = arg('owner-email')?.trim().toLowerCase()
    if (!name || !slug || !ownerEmail) {
        fail('Usage: npx tsx scripts/create-firm.ts --name "Smith Law" --slug smith-law --owner-email owner@example.com')
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
        fail('Slug must be lowercase letters, numbers, and single hyphens.')
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (!url || !serviceKey) {
        fail('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set. Values are not printed.')
    }

    const admin = createClient(url, serviceKey, {
        auth: { autoRefreshToken: false, persistSession: false },
    })
    let ownerId: string | undefined
    let page = 1
    for (;;) {
        const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 })
        if (error) {
            fail('Could not look up the owner account.')
        }
        const match = data.users.find((user) => user.email?.toLowerCase() === ownerEmail)
        if (match) {
            ownerId = match.id
            break
        }
        if (data.users.length < 200) break
        page += 1
    }
    if (!ownerId) {
        fail('No account exists for that owner email. Create the login first, then run this script.')
    }

    const { data: firm, error: firmError } = await admin
        .from('firms')
        .insert({ name, slug, status: 'pilot' })
        .select('id, slug')
        .single()

    if (firmError || !firm) {
        fail('Could not create the firm. The slug may already exist. Apply database/firms-schema.sql first.')
    }

    const { error: memberError } = await admin.from('firm_members').insert({
        firm_id: firm.id,
        user_id: ownerId,
        role: 'owner',
    })
    if (memberError) {
        fail(`Firm ${firm.id} was created but the owner membership was not. Remove that firm row and try again.`)
    }

    console.log(`Created pilot firm ${firm.slug} (${firm.id}) with an owner membership.`)
}

main().catch(() => {
    fail('Firm provisioning failed.')
})
