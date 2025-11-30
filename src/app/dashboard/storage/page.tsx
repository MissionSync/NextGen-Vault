'use client'

import { useState, useEffect } from 'react'
import { getStorageStats, getStorageQuota, getCleanupSuggestions, formatBytes } from '@/lib/storage-analytics'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import {
    HardDrive,
    Loader2,
    FileText,
    Image,
    Video,
    Music,
    Archive,
    AlertTriangle,
    TrendingUp,
    Trash2
} from 'lucide-react'

interface StorageStats {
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

interface StorageQuota {
    used: number
    limit: number
    percentage: number
}

interface CleanupSuggestion {
    type: string
    title: string
    description: string
    potentialSavings: number
    fileCount: number
}

export default function StoragePage() {
    const [stats, setStats] = useState<StorageStats | null>(null)
    const [quota, setQuota] = useState<StorageQuota | null>(null)
    const [suggestions, setSuggestions] = useState<CleanupSuggestion[]>([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        loadStorageData()
    }, [])

    const loadStorageData = async () => {
        try {
            setLoading(true)
            const [statsData, quotaData, suggestionsData] = await Promise.all([
                getStorageStats(),
                getStorageQuota(),
                getCleanupSuggestions()
            ])
            setStats(statsData)
            setQuota(quotaData)
            setSuggestions(suggestionsData)
        } catch (error) {
            console.error('Failed to load storage data:', error)
        } finally {
            setLoading(false)
        }
    }

    const getCategoryIcon = (category: string) => {
        switch (category.toLowerCase()) {
            case 'images':
                return <Image className="h-4 w-4" />
            case 'videos':
                return <Video className="h-4 w-4" />
            case 'audio':
                return <Music className="h-4 w-4" />
            case 'documents':
                return <FileText className="h-4 w-4" />
            default:
                return <Archive className="h-4 w-4" />
        }
    }

    const getCategoryColor = (category: string) => {
        const colors: Record<string, string> = {
            images: 'bg-blue-500',
            videos: 'bg-purple-500',
            audio: 'bg-green-500',
            documents: 'bg-orange-500',
            passwords: 'bg-red-500',
            memories: 'bg-pink-500'
        }
        return colors[category.toLowerCase()] || 'bg-gray-500'
    }

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
        )
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div>
                <h1 className="text-2xl font-bold tracking-tight">Storage Management</h1>
                <p className="text-muted-foreground">Monitor and optimize your vault storage.</p>
            </div>

            {/* Storage Quota Card */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <HardDrive className="h-5 w-5" />
                        Storage Usage
                    </CardTitle>
                    <CardDescription>
                        {quota && formatBytes(quota.used)} of {quota && formatBytes(quota.limit)} used
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="space-y-2">
                        <div className="flex items-center justify-between text-sm">
                            <span className="font-medium">
                                {quota?.percentage.toFixed(1)}% used
                            </span>
                            <span className="text-muted-foreground">
                                {quota && formatBytes(quota.limit - quota.used)} remaining
                            </span>
                        </div>
                        <Progress value={quota?.percentage || 0} className="h-2" />
                    </div>

                    {quota && quota.percentage > 80 && (
                        <div className="flex items-start gap-2 p-3 bg-orange-50 dark:bg-orange-950 rounded-lg border border-orange-200 dark:border-orange-800">
                            <AlertTriangle className="h-5 w-5 text-orange-600 dark:text-orange-400 mt-0.5" />
                            <div className="flex-1">
                                <p className="text-sm font-medium text-orange-900 dark:text-orange-100">
                                    Storage Almost Full
                                </p>
                                <p className="text-sm text-orange-700 dark:text-orange-300">
                                    Consider cleaning up old files or upgrading your storage plan.
                                </p>
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-2 gap-4 pt-2">
                        <div className="space-y-1">
                            <p className="text-sm text-muted-foreground">Total Files</p>
                            <p className="text-2xl font-bold">{stats?.totalFiles || 0}</p>
                        </div>
                        <div className="space-y-1">
                            <p className="text-sm text-muted-foreground">Total Size</p>
                            <p className="text-2xl font-bold">{stats && formatBytes(stats.totalSize)}</p>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Category Breakdown */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <TrendingUp className="h-5 w-5" />
                        Storage by Category
                    </CardTitle>
                    <CardDescription>
                        See how your storage is distributed across different file types
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {stats && stats.categoryBreakdown.length > 0 ? (
                        <div className="space-y-4">
                            {stats.categoryBreakdown.map((cat) => (
                                <div key={cat.category} className="space-y-2">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            {getCategoryIcon(cat.category)}
                                            <span className="font-medium capitalize">{cat.category}</span>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-sm font-medium">{formatBytes(cat.size)}</p>
                                            <p className="text-xs text-muted-foreground">{cat.count} files</p>
                                        </div>
                                    </div>
                                    <div className="relative h-2 bg-muted rounded-full overflow-hidden">
                                        <div
                                            className={`h-full ${getCategoryColor(cat.category)}`}
                                            style={{ width: `${(cat.size / stats.totalSize) * 100}%` }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-center text-muted-foreground py-8">
                            No files uploaded yet
                        </p>
                    )}
                </CardContent>
            </Card>

            {/* Cleanup Suggestions */}
            {suggestions.length > 0 && (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Trash2 className="h-5 w-5" />
                            Cleanup Suggestions
                        </CardTitle>
                        <CardDescription>
                            Free up space by reviewing these recommendations
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {suggestions.map((suggestion, index) => (
                            <div
                                key={index}
                                className="flex items-start justify-between p-4 border rounded-lg"
                            >
                                <div className="flex-1">
                                    <h4 className="font-medium">{suggestion.title}</h4>
                                    <p className="text-sm text-muted-foreground mt-1">
                                        {suggestion.description}
                                    </p>
                                    {suggestion.potentialSavings > 0 && (
                                        <p className="text-sm font-medium text-green-600 dark:text-green-400 mt-2">
                                            Potential savings: {formatBytes(suggestion.potentialSavings)}
                                        </p>
                                    )}
                                </div>
                                <Button variant="outline" size="sm">
                                    Review
                                </Button>
                            </div>
                        ))}
                    </CardContent>
                </Card>
            )}

            {/* Largest Files */}
            {stats && stats.largestFiles.length > 0 && (
                <Card>
                    <CardHeader>
                        <CardTitle>Largest Files</CardTitle>
                        <CardDescription>
                            Your top 10 largest files
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-3">
                            {stats.largestFiles.map((file) => (
                                <div
                                    key={file.id}
                                    className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                                >
                                    <div className="flex items-center gap-3 flex-1 min-w-0">
                                        {getCategoryIcon(file.category)}
                                        <div className="flex-1 min-w-0">
                                            <p className="font-medium truncate">{file.file_name}</p>
                                            <p className="text-xs text-muted-foreground capitalize">
                                                {file.category}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-sm font-medium">{formatBytes(file.file_size)}</p>
                                        <p className="text-xs text-muted-foreground">
                                            {new Date(file.created_at).toLocaleDateString()}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Storage Plan Card */}
            <Card>
                <CardHeader>
                    <CardTitle>Storage Plan</CardTitle>
                    <CardDescription>
                        Upgrade your plan for more storage
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="space-y-4">
                        <div className="flex items-center justify-between p-4 border rounded-lg bg-muted/50">
                            <div>
                                <p className="font-medium">Current Plan: Free</p>
                                <p className="text-sm text-muted-foreground">5 GB storage limit</p>
                            </div>
                            <Button variant="outline" disabled>
                                Current Plan
                            </Button>
                        </div>
                        <div className="flex items-center justify-between p-4 border rounded-lg">
                            <div>
                                <p className="font-medium">Pro Plan</p>
                                <p className="text-sm text-muted-foreground">50 GB storage • Priority support</p>
                            </div>
                            <Button>
                                Upgrade
                            </Button>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </div>
    )
}
