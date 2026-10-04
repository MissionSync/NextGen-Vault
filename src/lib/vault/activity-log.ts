import type { SupabaseClient } from '@supabase/supabase-js'

export async function logActivity(
    supabase: SupabaseClient,
    userId: string,
    action: string,
    resourceType: string,
    resourceId?: string,
    metadata?: Record<string, unknown>,
) {
    const { error } = await supabase.from('activity_log').insert({
        user_id: userId,
        action,
        resource_type: resourceType,
        resource_id: resourceId ?? null,
        metadata: metadata ?? null,
    })

    if (error) {
        console.error('Failed to log activity:', error.message)
    }
}
