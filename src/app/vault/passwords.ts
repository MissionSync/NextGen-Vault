'use server'

import { z } from 'zod'
import { decryptSecret, encryptSecret, getMasterKey, isServerEncrypted } from '@/lib/vault/crypto'
import { requireUser } from '@/lib/vault/session'
import type { VaultPassword } from '@/types/vault'

const passwordSchema = z.object({
    title: z.string().trim().min(1).max(200),
    username: z.string().trim().min(1).max(200),
    password: z.string().min(1).max(500),
    url: z.string().trim().max(2000).optional().or(z.literal('')),
    category: z.enum(['social_media', 'general']),
    notes: z.string().trim().max(2000).optional().or(z.literal('')),
})

function emptyToNull(value: string | undefined): string | null {
    const trimmed = value?.trim()
    return trimmed ? trimmed : null
}

export async function listPasswords(): Promise<VaultPassword[]> {
    const { supabase, user } = await requireUser()
    const { data, error } = await supabase
        .from('passwords')
        .select('id, title, username, password, url, category, notes, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

    if (error) {
        throw new Error('Failed to load passwords')
    }

    const masterKey = getMasterKey()
    const results: VaultPassword[] = []
    for (const row of data || []) {
        const stored = String(row.password)
        let plaintext = stored
        if (isServerEncrypted(stored)) {
            try {
                plaintext = decryptSecret(stored, masterKey)
            } catch {
                throw new Error('Failed to load passwords')
            }
        } else {
            const encrypted = encryptSecret(stored, masterKey)
            const { error: upgradeError } = await supabase
                .from('passwords')
                .update({ password: encrypted })
                .eq('id', row.id)
                .eq('user_id', user.id)
            if (upgradeError) {
                throw new Error('Failed to protect a stored password')
            }
        }

        results.push({
            id: String(row.id),
            title: String(row.title),
            username: String(row.username),
            password: plaintext,
            url: row.url == null ? null : String(row.url),
            category: row.category === 'social_media' ? 'social_media' : 'general',
            notes: row.notes == null ? null : String(row.notes),
            created_at: String(row.created_at),
        })
    }
    return results
}

export async function addPassword(input: {
    title: string
    username: string
    password: string
    url?: string
    category: 'social_media' | 'general'
    notes?: string
}): Promise<void> {
    const parsed = passwordSchema.safeParse(input)
    if (!parsed.success) {
        throw new Error(parsed.error.issues.map((issue) => issue.message).join('. '))
    }

    const { supabase, user } = await requireUser()
    const { error } = await supabase.from('passwords').insert({
        user_id: user.id,
        title: parsed.data.title,
        username: parsed.data.username,
        password: encryptSecret(parsed.data.password, getMasterKey()),
        url: emptyToNull(parsed.data.url),
        category: parsed.data.category,
        notes: emptyToNull(parsed.data.notes),
    })

    if (error) {
        throw new Error('Failed to save password')
    }
}

export async function deletePassword(id: string): Promise<void> {
    const { supabase, user } = await requireUser()
    const { error } = await supabase
        .from('passwords')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id)

    if (error) {
        throw new Error('Failed to delete password')
    }
}
