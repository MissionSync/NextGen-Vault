import { createClient } from './supabase/client'

export interface StorageStats {
    totalSize: number
    totalFiles: number
    categoryBreakdown: {
        category: string
        count: number
        size: number
    }[]
    largestFiles: {
        id: string
        file_name: string
        file_size: number
        category: string
        created_at: string
    }[]
}

export interface StorageQuota {
    used: number
    limit: number
    percentage: number
}

/**
 * Get comprehensive storage statistics
 */
export async function getStorageStats(): Promise<StorageStats> {
    const supabase = createClient()

    // Get all files for the current user
    const { data: files, error } = await supabase
        .from('files')
        .select('id, file_name, file_size, category, created_at')
        .order('file_size', { ascending: false })

    if (error) {
        throw new Error(`Failed to fetch storage stats: ${error.message}`)
    }

    if (!files || files.length === 0) {
        return {
            totalSize: 0,
            totalFiles: 0,
            categoryBreakdown: [],
            largestFiles: []
        }
    }

    // Calculate total size
    const totalSize = files.reduce((sum, file) => sum + file.file_size, 0)

    // Calculate category breakdown
    const categoryMap = new Map<string, { count: number, size: number }>()

    files.forEach(file => {
        const existing = categoryMap.get(file.category) || { count: 0, size: 0 }
        categoryMap.set(file.category, {
            count: existing.count + 1,
            size: existing.size + file.file_size
        })
    })

    const categoryBreakdown = Array.from(categoryMap.entries()).map(([category, stats]) => ({
        category,
        count: stats.count,
        size: stats.size
    }))

    // Get top 10 largest files
    const largestFiles = files.slice(0, 10)

    return {
        totalSize,
        totalFiles: files.length,
        categoryBreakdown,
        largestFiles
    }
}

/**
 * Get storage quota information based on the user's subscription plan
 */
export async function getStorageQuota(): Promise<StorageQuota> {
    const supabase = createClient()
    const stats = await getStorageStats()

    // Try to get the user's subscription to determine storage limit
    let limit = 5 * 1024 * 1024 * 1024 // Default: 5GB (free plan)

    try {
        const { data: subscription } = await supabase
            .from('subscriptions')
            .select('storage_limit_bytes')
            .single()

        if (subscription?.storage_limit_bytes) {
            limit = subscription.storage_limit_bytes
        }
    } catch {
        // Use default if subscriptions table doesn't exist yet
    }

    return {
        used: stats.totalSize,
        limit,
        percentage: (stats.totalSize / limit) * 100
    }
}

/**
 * Format bytes to human-readable format
 */
export function formatBytes(bytes: number, decimals = 2): string {
    if (bytes === 0) return '0 Bytes'

    const k = 1024
    const dm = decimals < 0 ? 0 : decimals
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB']

    const i = Math.floor(Math.log(bytes) / Math.log(k))

    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i]
}

/**
 * Get cleanup suggestions based on file analysis
 */
export async function getCleanupSuggestions() {
    const supabase = createClient()

    const { data: files, error } = await supabase
        .from('files')
        .select('id, file_name, file_size, category, created_at')

    if (error || !files) {
        return []
    }

    const suggestions = []
    const now = new Date()
    const sixMonthsAgo = new Date(now.setMonth(now.getMonth() - 6))

    // Find old large files
    const oldLargeFiles = files.filter(file => {
        const fileDate = new Date(file.created_at)
        return fileDate < sixMonthsAgo && file.file_size > 10 * 1024 * 1024 // > 10MB
    })

    if (oldLargeFiles.length > 0) {
        const totalSize = oldLargeFiles.reduce((sum, f) => sum + f.file_size, 0)
        suggestions.push({
            type: 'old_large_files',
            title: 'Old Large Files',
            description: `You have ${oldLargeFiles.length} files older than 6 months that are larger than 10MB`,
            potentialSavings: totalSize,
            fileCount: oldLargeFiles.length
        })
    }

    // Find duplicate file names (potential duplicates)
    const nameMap = new Map<string, number>()
    files.forEach(file => {
        nameMap.set(file.file_name, (nameMap.get(file.file_name) || 0) + 1)
    })

    const duplicateNames = Array.from(nameMap.entries()).filter(([_, count]) => count > 1)
    if (duplicateNames.length > 0) {
        suggestions.push({
            type: 'duplicate_names',
            title: 'Potential Duplicate Files',
            description: `${duplicateNames.length} file names appear multiple times`,
            potentialSavings: 0,
            fileCount: duplicateNames.reduce((sum, [_, count]) => sum + count, 0)
        })
    }

    return suggestions
}
