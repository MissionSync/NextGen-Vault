'use server'

import { requireUser } from '@/lib/vault/session'
import type { ActivityLog } from '@/types'

export async function listActivity(limit = 50): Promise<ActivityLog[]> {
    const bounded = Number.isFinite(limit) ? Math.min(Math.max(Math.floor(limit), 1), 100) : 50
    const { supabase, user } = await requireUser()
    const { data, error } = await supabase
        .from('activity_log')
        .select('id, user_id, action, resource_type, resource_id, metadata, ip_address, user_agent, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(bounded)

    if (error) {
        throw new Error('Failed to list activity')
    }
    return (data || []) as ActivityLog[]
}
