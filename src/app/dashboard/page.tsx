'use client'

import Link from 'next/link'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { FileText, Image as ImageIcon, Key, Plus, ShieldCheck, Download, Trash2, Loader2 } from 'lucide-react'
import { UploadDialog } from '@/components/upload-dialog'
import { useState, useEffect } from 'react'
import { listFiles, downloadFile, deleteFile, type FileMetadata } from '@/lib/storage'
import { createClient } from '@/lib/supabase/client'

interface Beneficiary {
    id: string
    name: string
    email: string
    relation?: string
    status: string
}

export default function DashboardPage() {
    const [files, setFiles] = useState<FileMetadata[]>([])
    const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([])
    const [loading, setLoading] = useState(true)
    const [downloading, setDownloading] = useState<string | null>(null)
    const [refreshKey, setRefreshKey] = useState(0)

    const supabase = createClient()

    useEffect(() => {
        loadFiles()
        loadBeneficiaries()
    }, [refreshKey])

    const loadFiles = async () => {
        try {
            setLoading(true)
            const data = await listFiles()
            setFiles(data)
        } catch (error) {
            console.error('Failed to load files:', error)
        } finally {
            setLoading(false)
        }
    }

    const loadBeneficiaries = async () => {
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return

            const { data, error } = await supabase
                .from('beneficiaries')
                .select('*')
                .eq('user_id', user.id)
                .order('created_at', { ascending: false })
                .limit(3)

            if (error) throw error
            setBeneficiaries(data || [])
        } catch (error) {
            console.error('Failed to load beneficiaries:', error)
        }
    }

    const handleUploadComplete = () => {
        setRefreshKey(prev => prev + 1)
    }

    const handleDownload = async (file: FileMetadata) => {
        try {
            setDownloading(file.id)
            const blob = await downloadFile(file.id)

            // Create download link
            const url = window.URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = file.file_name
            document.body.appendChild(a)
            a.click()
            window.URL.revokeObjectURL(url)
            document.body.removeChild(a)
        } catch (error) {
            console.error('Download failed:', error)
            alert('Failed to download file')
        } finally {
            setDownloading(null)
        }
    }

    const handleDelete = async (id: string) => {
        if (!confirm('Are you sure you want to delete this file?')) return

        try {
            await deleteFile(id)
            setRefreshKey(prev => prev + 1)
        } catch (error) {
            console.error('Delete failed:', error)
            alert('Failed to delete file')
        }
    }

    const formatSize = (bytes: number) => {
        if (bytes === 0) return '0 B'
        const k = 1024
        const sizes = ['B', 'KB', 'MB', 'GB']
        const i = Math.floor(Math.log(bytes) / Math.log(k))
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
    }

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        })
    }

    // Calculate stats
    const totalSize = files.reduce((acc, file) => acc + file.file_size, 0)
    const fileCount = files.length
    const photoCount = files.filter(f => f.category === 'photos').length
    const passwordCount = files.filter(f => f.category === 'passwords').length

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
                <div className="flex items-center gap-2">
                    <UploadDialog onUploadComplete={handleUploadComplete}>
                        <Button>
                            <Plus className="mr-2 h-4 w-4" /> New Upload
                        </Button>
                    </UploadDialog>
                </div>
            </div>

            {/* Stats Grid */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Total Storage</CardTitle>
                        <ShieldCheck className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{formatSize(totalSize)}</div>
                        <p className="text-xs text-muted-foreground">Encrypted & Secured</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Files Secured</CardTitle>
                        <FileText className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{fileCount}</div>
                        <p className="text-xs text-muted-foreground">Total documents</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Memories</CardTitle>
                        <ImageIcon className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{photoCount}</div>
                        <p className="text-xs text-muted-foreground">Photos & Videos</p>
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Passwords</CardTitle>
                        <Key className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{passwordCount}</div>
                        <p className="text-xs text-muted-foreground">Accounts secured</p>
                    </CardContent>
                </Card>
            </div>

            {/* Recent Activity / Quick Access */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
                <Card className="col-span-4">
                    <CardHeader>
                        <CardTitle>Recent Files</CardTitle>
                        <CardDescription>
                            Your recently uploaded or accessed documents.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {loading ? (
                            <div className="flex justify-center py-8">
                                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                            </div>
                        ) : files.length === 0 ? (
                            <div className="text-center py-8 text-muted-foreground">
                                No files uploaded yet.
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {files.slice(0, 5).map((file) => (
                                    <div key={file.id} className="flex items-center justify-between border-b pb-4 last:border-0 last:pb-0">
                                        <div className="flex items-center gap-4">
                                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gray-100 dark:bg-gray-800">
                                                <FileText className="h-5 w-5 text-gray-500" />
                                            </div>
                                            <div>
                                                <p className="text-sm font-medium leading-none truncate max-w-[200px]">{file.file_name}</p>
                                                <p className="text-sm text-muted-foreground">{formatDate(file.created_at)}</p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <span className="text-sm text-muted-foreground mr-2">{formatSize(file.file_size)}</span>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => handleDownload(file)}
                                                disabled={downloading === file.id}
                                            >
                                                {downloading === file.id ? (
                                                    <Loader2 className="h-4 w-4 animate-spin" />
                                                ) : (
                                                    <Download className="h-4 w-4" />
                                                )}
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                className="text-red-500 hover:text-red-600 hover:bg-red-50"
                                                onClick={() => handleDelete(file.id)}
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>
                <Card className="col-span-3">
                    <CardHeader>
                        <CardTitle>Beneficiary Status</CardTitle>
                        <CardDescription>
                            Status of your designated beneficiaries.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        {beneficiaries.length === 0 ? (
                            <div className="text-center py-8 text-muted-foreground">
                                No beneficiaries added yet.
                            </div>
                        ) : (
                            <div className="space-y-4">
                                {beneficiaries.map((person) => {
                                    const statusColor = person.status === 'active'
                                        ? 'bg-green-500'
                                        : person.status === 'pending'
                                            ? 'bg-yellow-500'
                                            : 'bg-gray-500'
                                    const statusLabel = person.status === 'active'
                                        ? 'Active'
                                        : person.status === 'pending'
                                            ? 'Pending Invite'
                                            : 'Inactive'

                                    return (
                                        <div key={person.id} className="flex items-center justify-between">
                                            <div className="flex items-center gap-4">
                                                <Avatar className="h-8 w-8">
                                                    <AvatarFallback>{person.name.charAt(0)}</AvatarFallback>
                                                </Avatar>
                                                <div>
                                                    <p className="text-sm font-medium leading-none">{person.name}</p>
                                                    <p className="text-xs text-muted-foreground">{person.relation || 'No relation specified'}</p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <div className={`h-2 w-2 rounded-full ${statusColor}`} />
                                                <span className="text-xs text-muted-foreground">{statusLabel}</span>
                                            </div>
                                        </div>
                                    )
                                })}
                            </div>
                        )}
                        <div className="mt-6">
                            <Button variant="outline" className="w-full" asChild>
                                <Link href="/dashboard/beneficiaries">Manage Beneficiaries</Link>
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    )
}
