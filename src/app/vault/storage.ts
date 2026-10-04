'use server'

import { FREE_STORAGE_LIMIT_BYTES } from '@/lib/vault/policy'
import { requireUser } from '@/lib/vault/session'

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

export interface CleanupSuggestion {
    type: string
    title: string
    description: string
    potentialSavings: number
    fileCount: number
}

interface FileRow {
    id: string
    file_name: string
    file_size: number
    category: string
    created_at: string
}

function buildSuggestions(files: FileRow[]): CleanupSuggestion[] {
    const suggestions: CleanupSuggestion[] = []
    const sixMonthsAgo = new Date()
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6)

    const oldLargeFiles = files.filter((file) => {
        return new Date(file.created_at) < sixMonthsAgo && file.file_size > 10 * 1024 * 1024
    })
    if (oldLargeFiles.length > 0) {
        suggestions.push({
            type: 'old_large_files',
            title: 'Old Large Files',
            description: `You have ${oldLargeFiles.length} files older than 6 months that are larger than 10MB`,
            potentialSavings: oldLargeFiles.reduce((sum, file) => sum + file.file_size, 0),
            fileCount: oldLargeFiles.length,
        })
    }

    const nameMap = new Map<string, number>()
    files.forEach((file) => {
        nameMap.set(file.file_name, (nameMap.get(file.file_name) || 0) + 1)
    })
    const duplicateNames = Array.from(nameMap.values()).filter((count) => count > 1)
    if (duplicateNames.length > 0) {
        suggestions.push({
            type: 'duplicate_names',
            title: 'Potential Duplicate Files',
            description: `${duplicateNames.length} file names appear multiple times`,
            potentialSavings: 0,
            fileCount: duplicateNames.reduce((sum, count) => sum + count, 0),
        })
    }
    return suggestions
}

export async function getStorageOverview(): Promise<{
    stats: StorageStats
    quota: StorageQuota
    suggestions: CleanupSuggestion[]
}> {
    const { supabase, user } = await requireUser()
    const { data, error } = await supabase
        .from('files')
        .select('id, file_name, file_size, category, created_at')
        .eq('user_id', user.id)
        .order('file_size', { ascending: false })

    if (error) {
        throw new Error('Failed to fetch storage stats')
    }

    const files = (data || []) as FileRow[]
    const totalSize = files.reduce((sum, file) => sum + Number(file.file_size), 0)
    const categoryMap = new Map<string, { count: number; size: number }>()
    files.forEach((file) => {
        const existing = categoryMap.get(file.category) || { count: 0, size: 0 }
        categoryMap.set(file.category, {
            count: existing.count + 1,
            size: existing.size + Number(file.file_size),
        })
    })

    const { data: subscription } = await supabase
        .from('subscriptions')
        .select('storage_limit_bytes')
        .eq('user_id', user.id)
        .maybeSingle()

    const limit = Number(subscription?.storage_limit_bytes) || FREE_STORAGE_LIMIT_BYTES
    return {
        stats: {
            totalSize,
            totalFiles: files.length,
            categoryBreakdown: Array.from(categoryMap.entries()).map(([category, stats]) => ({
                category,
                count: stats.count,
                size: stats.size,
            })),
            largestFiles: files.slice(0, 10).map((file) => ({
                id: file.id,
                file_name: file.file_name,
                file_size: Number(file.file_size),
                category: file.category,
                created_at: file.created_at,
            })),
        },
        quota: {
            used: totalSize,
            limit,
            percentage: limit === 0 ? 0 : (totalSize / limit) * 100,
        },
        suggestions: buildSuggestions(files.map((file) => ({ ...file, file_size: Number(file.file_size) }))),
    }
}
