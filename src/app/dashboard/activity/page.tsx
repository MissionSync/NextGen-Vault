'use client'

import { useState, useEffect } from 'react'
import { listActivity } from '@/app/vault/activity'
import { ActivityLog } from '@/types'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
    Activity,
    Upload,
    Trash2,
    UserPlus,
    UserMinus,
    Mail,
    Loader2,
    Download,
    Filter,
    Settings as SettingsIcon
} from 'lucide-react'
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"

const ACTION_TYPES = [
    { value: 'all', label: 'All Actions' },
    { value: 'upload', label: 'File Uploads' },
    { value: 'delete', label: 'File Deletions' },
    { value: 'add', label: 'Beneficiary Added' },
    { value: 'revoke', label: 'Beneficiary Removed' },
    { value: 'release', label: 'Access Released' },
    { value: 'invite', label: 'Invitations Sent' },
    { value: 'update', label: 'Settings Updated' },
]

export default function ActivityPage() {
    const [logs, setLogs] = useState<ActivityLog[]>([])
    const [filteredLogs, setFilteredLogs] = useState<ActivityLog[]>([])
    const [loading, setLoading] = useState(true)
    const [filterAction, setFilterAction] = useState('all')

    useEffect(() => {
        loadActivity()
    }, [])

    useEffect(() => {
        if (filterAction === 'all') {
            setFilteredLogs(logs)
        } else {
            setFilteredLogs(logs.filter(log => log.action === filterAction))
        }
    }, [filterAction, logs])

    const loadActivity = async () => {
        try {
            const data = await listActivity()
            setLogs(data)
            setFilteredLogs(data)
        } catch (error) {
            console.error('Failed to load activity:', error)
        } finally {
            setLoading(false)
        }
    }

    const exportToCSV = () => {
        const headers = ['Date', 'Action', 'Resource Type', 'Description']
        const rows = filteredLogs.map(log => {
            const meta = (log.metadata || {}) as Record<string, string>
            let description = ''

            switch (log.action) {
                case 'upload':
                    description = `Uploaded file: ${meta.file_name}`
                    break
                case 'delete':
                    description = `Deleted file: ${meta.file_name}`
                    break
                case 'add':
                    description = `Added beneficiary: ${meta.name}`
                    break
                case 'remove':
                case 'revoke':
                    description = `Removed beneficiary: ${meta.name}`
                    break
                case 'release':
                    description = `Released vault access to: ${meta.name}`
                    break
                case 'invite':
                    description = `Sent invitation to: ${meta.email}`
                    break
                case 'update':
                    description = `Updated ${log.resource_type.replace('_', ' ')}`
                    break
                default:
                    description = `${log.action} on ${log.resource_type}`
            }

            return [
                new Date(log.created_at).toLocaleString(),
                log.action,
                log.resource_type,
                description
            ]
        })

        const csvContent = [
            headers.join(','),
            ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
        ].join('\n')

        const blob = new Blob([csvContent], { type: 'text/csv' })
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `activity-log-${new Date().toISOString().split('T')[0]}.csv`
        a.click()
        window.URL.revokeObjectURL(url)
    }

    const getIcon = (action: string) => {
        if (action === 'upload') return <Upload className="h-4 w-4 text-blue-500" />
        if (action === 'delete') return <Trash2 className="h-4 w-4 text-red-500" />
        if (action === 'add') return <UserPlus className="h-4 w-4 text-green-500" />
        if (action === 'remove' || action === 'revoke') return <UserMinus className="h-4 w-4 text-red-500" />
        if (action === 'release') return <UserPlus className="h-4 w-4 text-green-500" />
        if (action === 'invite') return <Mail className="h-4 w-4 text-purple-500" />
        if (action === 'update') return <SettingsIcon className="h-4 w-4 text-orange-500" />
        return <Activity className="h-4 w-4 text-gray-500" />
    }

    const getDescription = (log: ActivityLog) => {
        const meta = (log.metadata || {}) as Record<string, string>

        switch (log.action) {
            case 'upload':
                return <span>Uploaded file <span className="font-medium">{meta.file_name}</span></span>
            case 'delete':
                return <span>Deleted file <span className="font-medium">{meta.file_name}</span></span>
            case 'add':
                return <span>Added beneficiary <span className="font-medium">{meta.name}</span></span>
            case 'remove':
            case 'revoke':
                return <span>Removed beneficiary <span className="font-medium">{meta.name}</span></span>
            case 'release':
                return <span>Released vault access to <span className="font-medium">{meta.name}</span></span>
            case 'invite':
                return <span>Sent invitation to <span className="font-medium">{meta.email}</span></span>
            case 'update':
                return <span>Updated {log.resource_type.replace('_', ' ')}</span>
            default:
                return <span>Performed {log.action} on {log.resource_type}</span>
        }
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">Activity Log</h1>
                    <p className="text-muted-foreground">Recent actions and events in your vault.</p>
                </div>
                <div className="flex items-center gap-2">
                    <Select value={filterAction} onValueChange={setFilterAction}>
                        <SelectTrigger className="w-[180px]">
                            <Filter className="h-4 w-4 mr-2" />
                            <SelectValue placeholder="Filter by action" />
                        </SelectTrigger>
                        <SelectContent>
                            {ACTION_TYPES.map(type => (
                                <SelectItem key={type.value} value={type.value}>
                                    {type.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Button
                        onClick={exportToCSV}
                        variant="outline"
                        disabled={filteredLogs.length === 0}
                    >
                        <Download className="h-4 w-4 mr-2" />
                        Export
                    </Button>
                </div>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                        <span>Recent Activity</span>
                        <span className="text-sm font-normal text-muted-foreground">
                            {filteredLogs.length} {filteredLogs.length === 1 ? 'event' : 'events'}
                        </span>
                    </CardTitle>
                </CardHeader>
                <CardContent>
                    {loading ? (
                        <div className="flex justify-center py-8">
                            <Loader2 className="h-8 w-8 animate-spin text-primary" />
                        </div>
                    ) : filteredLogs.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                            {filterAction === 'all'
                                ? 'No activity recorded yet.'
                                : 'No activity found for this filter.'}
                        </div>
                    ) : (
                        <div className="space-y-8">
                            {filteredLogs.map((log) => (
                                <div key={log.id} className="flex items-start gap-4">
                                    <div className="mt-1 p-2 bg-muted rounded-full">
                                        {getIcon(log.action)}
                                    </div>
                                    <div className="flex-1 space-y-1">
                                        <p className="text-sm text-foreground">
                                            {getDescription(log)}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            {new Date(log.created_at).toLocaleString()}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    )
}
