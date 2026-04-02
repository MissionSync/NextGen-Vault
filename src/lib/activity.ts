import { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import { ActivityLog } from '@/types'

/**
 * Log a user activity to the database
 */
export async function logActivity(
    action: string,
    resourceType: string,
    resourceId?: string,
    metadata?: Record<string, unknown>,
    supabaseClient?: SupabaseClient
) {
    const supabase = supabaseClient || createClient()

    try {
        const { data: { user } } = await supabase.auth.getUser()

        if (!user) {
            console.warn('Cannot log activity: User not authenticated')
            return
        }

        const { error } = await supabase
            .from('activity_log')
            .insert({
                user_id: user.id,
                action,
                resource_type: resourceType,
                resource_id: resourceId,
                metadata
            })

        if (error) {
            console.error('Failed to log activity:', error)
        }
    } catch (error) {
        console.error('Error logging activity:', error)
    }
}

/**
 * List recent activity logs
 */
export async function listActivity(limit = 50): Promise<ActivityLog[]> {
    const supabase = createClient()

    const { data, error } = await supabase
        .from('activity_log')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(limit)

    if (error) {
        console.error('Failed to list activity:', error)
        throw error
    }

    return data || []
}
