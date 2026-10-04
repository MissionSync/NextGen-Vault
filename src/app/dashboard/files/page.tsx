'use client'

import { useState, useEffect } from 'react'
import { listFiles, listSharedFiles, downloadFile, deleteFile, bulkDeleteFiles, bulkUpdateCategory } from '@/app/vault/files'
import { exportFilesToCSV, base64ToBlob } from '@/lib/export-files'
import type { VaultFile } from '@/types/vault'
import { UploadDialog } from '@/components/upload-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import {
    Search,
    LayoutGrid,
    List as ListIcon,
    FileText,
    Download,
    Trash2,
    MoreVertical,
    Loader2,
    Plus,
    Image as ImageIcon,
    Key,
    File,
    CheckSquare,
    XSquare,
    FolderEdit,
    FileDown
} from 'lucide-react'
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { toast } from 'sonner'

export default function FilesPage() {
    const [files, setFiles] = useState<VaultFile[]>([])
    const [sharedFiles, setSharedFiles] = useState<VaultFile[]>([])
    const [loading, setLoading] = useState(true)
    const [searchQuery, setSearchQuery] = useState('')
    const [categoryFilter, setCategoryFilter] = useState('all')
    const [viewMode, setViewMode] = useState<'list' | 'grid'>('list')
    const [downloading, setDownloading] = useState<string | null>(null)
    const [refreshKey, setRefreshKey] = useState(0)
    const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set())
    const [bulkActionLoading, setBulkActionLoading] = useState(false)

    useEffect(() => {
        loadFiles()
    }, [refreshKey])

    const loadFiles = async () => {
        try {
            setLoading(true)
            const [ownFiles, shared] = await Promise.all([listFiles(), listSharedFiles()])
            setFiles(ownFiles)
            setSharedFiles(shared)
        } catch (error) {
            console.error('Failed to load files:', error)
            toast.error('Failed to load files')
        } finally {
            setLoading(false)
        }
    }

    const handleUploadComplete = () => {
        setRefreshKey(prev => prev + 1)
    }

    const handleDownload = async (file: VaultFile) => {
        try {
            setDownloading(file.id)
            const result = await downloadFile(file.id)
            const blob = base64ToBlob(result.dataBase64, result.mimeType)

            const url = window.URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = result.fileName
            document.body.appendChild(a)
            a.click()
            window.URL.revokeObjectURL(url)
            document.body.removeChild(a)
            toast.success('File downloaded successfully')
        } catch (error) {
            console.error('Download failed:', error)
            toast.error('Failed to download file')
        } finally {
            setDownloading(null)
        }
    }

    const handleDelete = async (id: string) => {
        if (!confirm('Are you sure you want to delete this file? This action cannot be undone.')) return

        try {
            await deleteFile(id)
            setRefreshKey(prev => prev + 1)
            toast.success('File deleted successfully')
        } catch (error) {
            console.error('Delete failed:', error)
            toast.error('Failed to delete file')
        }
    }

    const handleBulkDelete = async () => {
        if (selectedFiles.size === 0) return

        if (!confirm(`Are you sure you want to delete ${selectedFiles.size} file(s)? This action cannot be undone.`)) return

        try {
            setBulkActionLoading(true)
            const result = await bulkDeleteFiles(Array.from(selectedFiles))

            if (result.success > 0) {
                toast.success(`Successfully deleted ${result.success} file(s)`)
            }
            if (result.failed > 0) {
                toast.error(`Failed to delete ${result.failed} file(s)`)
            }

            setSelectedFiles(new Set())
            setRefreshKey(prev => prev + 1)
        } catch (error) {
            console.error('Bulk delete failed:', error)
            toast.error('Bulk delete operation failed')
        } finally {
            setBulkActionLoading(false)
        }
    }

    const handleBulkCategoryChange = async (category: string) => {
        if (selectedFiles.size === 0) return

        try {
            setBulkActionLoading(true)
            const result = await bulkUpdateCategory(Array.from(selectedFiles), category)

            if (result.success > 0) {
                toast.success(`Updated category for ${result.success} file(s)`)
            }
            if (result.failed > 0) {
                toast.error(`Failed to update ${result.failed} file(s)`)
            }

            setSelectedFiles(new Set())
            setRefreshKey(prev => prev + 1)
        } catch (error) {
            console.error('Bulk category update failed:', error)
            toast.error('Failed to update categories')
        } finally {
            setBulkActionLoading(false)
        }
    }

    const handleExportAll = () => {
        const filesToExport = filteredFiles.length > 0 ? filteredFiles : files
        exportFilesToCSV(filesToExport)
        toast.success(`Exported ${filesToExport.length} file(s) to CSV`)
    }

    const toggleFileSelection = (fileId: string) => {
        const newSelection = new Set(selectedFiles)
        if (newSelection.has(fileId)) {
            newSelection.delete(fileId)
        } else {
            newSelection.add(fileId)
        }
        setSelectedFiles(newSelection)
    }

    const toggleSelectAll = () => {
        if (selectedFiles.size === filteredFiles.length) {
            setSelectedFiles(new Set())
        } else {
            setSelectedFiles(new Set(filteredFiles.map(f => f.id)))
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

    const getFileIcon = (mimeType: string, category: string, className: string = "h-8 w-8") => {
        if (category === 'photos' || mimeType.startsWith('image/')) return <ImageIcon className={`${className} text-blue-500`} />
        if (category === 'passwords') return <Key className={`${className} text-yellow-500`} />
        return <FileText className={`${className} text-gray-500`} />
    }

    const filteredFiles = files.filter(file => {
        const matchesSearch = file.file_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (file.description && file.description.toLowerCase().includes(searchQuery.toLowerCase()))
        const matchesCategory = categoryFilter === 'all' || file.category === categoryFilter
        return matchesSearch && matchesCategory
    })

    const allSelected = filteredFiles.length > 0 && selectedFiles.size === filteredFiles.length

    return (
        <div className="space-y-6 h-full flex flex-col">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight">My Vault</h1>
                    <p className="text-muted-foreground">Manage your secure files and documents.</p>
                </div>
                <div className="flex items-center gap-2">
                    <Button variant="outline" onClick={handleExportAll} disabled={files.length === 0}>
                        <FileDown className="mr-2 h-4 w-4" />
                        Export All
                    </Button>
                    <UploadDialog onUploadComplete={handleUploadComplete}>
                        <Button>
                            <Plus className="mr-2 h-4 w-4" /> Upload File
                        </Button>
                    </UploadDialog>
                </div>
            </div>

            {/* Bulk Actions Bar */}
            {selectedFiles.size > 0 && (
                <div className="flex items-center justify-between bg-primary/10 border border-primary/20 rounded-lg p-4">
                    <div className="flex items-center gap-4">
                        <span className="font-medium">
                            {selectedFiles.size} file(s) selected
                        </span>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedFiles(new Set())}
                        >
                            <XSquare className="mr-2 h-4 w-4" />
                            Clear Selection
                        </Button>
                    </div>
                    <div className="flex items-center gap-2">
                        <Select onValueChange={handleBulkCategoryChange} disabled={bulkActionLoading}>
                            <SelectTrigger className="w-[180px]">
                                <FolderEdit className="mr-2 h-4 w-4" />
                                <SelectValue placeholder="Change Category" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="documents">Documents</SelectItem>
                                <SelectItem value="photos">Photos & Videos</SelectItem>
                                <SelectItem value="passwords">Passwords</SelectItem>
                                <SelectItem value="financial">Financial</SelectItem>
                                <SelectItem value="medical">Medical</SelectItem>
                                <SelectItem value="other">Other</SelectItem>
                            </SelectContent>
                        </Select>
                        <Button
                            variant="destructive"
                            size="sm"
                            onClick={handleBulkDelete}
                            disabled={bulkActionLoading}
                        >
                            {bulkActionLoading ? (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            ) : (
                                <Trash2 className="mr-2 h-4 w-4" />
                            )}
                            Delete Selected
                        </Button>
                    </div>
                </div>
            )}

            {/* Toolbar */}
            <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-card p-4 rounded-lg border shadow-sm">
                <div className="flex items-center gap-2 w-full sm:w-auto flex-1">
                    <div className="relative w-full sm:max-w-xs">
                        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search files..."
                            className="pl-9"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                    <select
                        className="h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                    >
                        <option value="all">All Categories</option>
                        <option value="documents">Documents</option>
                        <option value="photos">Photos & Videos</option>
                        <option value="passwords">Passwords</option>
                        <option value="financial">Financial</option>
                        <option value="medical">Medical</option>
                        <option value="other">Other</option>
                    </select>
                </div>

                <div className="flex items-center gap-2 border-l pl-4 ml-auto sm:ml-0">
                    <Button
                        variant={viewMode === 'list' ? 'secondary' : 'ghost'}
                        size="icon"
                        onClick={() => setViewMode('list')}
                        title="List View"
                    >
                        <ListIcon className="h-4 w-4" />
                    </Button>
                    <Button
                        variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
                        size="icon"
                        onClick={() => setViewMode('grid')}
                        title="Grid View"
                    >
                        <LayoutGrid className="h-4 w-4" />
                    </Button>
                </div>
            </div>

            {/* Content */}
            {loading ? (
                <div className="flex-1 flex items-center justify-center min-h-[300px]">
                    <div className="flex flex-col items-center gap-2">
                        <Loader2 className="h-8 w-8 animate-spin text-primary" />
                        <p className="text-muted-foreground">Loading your vault...</p>
                    </div>
                </div>
            ) : filteredFiles.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center min-h-[300px] border-2 border-dashed rounded-lg p-8 text-center">
                    <div className="bg-muted/50 p-4 rounded-full mb-4">
                        <File className="h-10 w-10 text-muted-foreground" />
                    </div>
                    <h3 className="text-lg font-semibold">No files found</h3>
                    <p className="text-muted-foreground max-w-sm mt-2 mb-6">
                        {searchQuery || categoryFilter !== 'all'
                            ? "Try adjusting your search or filters to find what you're looking for."
                            : "Your vault is empty. Upload your first secure file to get started."}
                    </p>
                    {(searchQuery || categoryFilter !== 'all') ? (
                        <Button variant="outline" onClick={() => { setSearchQuery(''); setCategoryFilter('all'); }}>
                            Clear Filters
                        </Button>
                    ) : (
                        <UploadDialog onUploadComplete={handleUploadComplete}>
                            <Button>Upload File</Button>
                        </UploadDialog>
                    )}
                </div>
            ) : (
                <>
                    {viewMode === 'list' ? (
                        <div className="rounded-md border bg-card">
                            <div className="grid grid-cols-12 gap-4 p-4 border-b font-medium text-sm text-muted-foreground">
                                <div className="col-span-1 flex items-center">
                                    <Checkbox
                                        checked={allSelected}
                                        onCheckedChange={toggleSelectAll}
                                    />
                                </div>
                                <div className="col-span-5 sm:col-span-4">Name</div>
                                <div className="col-span-3 sm:col-span-2">Category</div>
                                <div className="hidden sm:block col-span-2">Size</div>
                                <div className="hidden sm:block col-span-2">Date</div>
                                <div className="col-span-3 sm:col-span-1 text-right">Actions</div>
                            </div>
                            <div className="divide-y">
                                {filteredFiles.map((file) => (
                                    <div key={file.id} className="grid grid-cols-12 gap-4 p-4 items-center hover:bg-muted/50 transition-colors">
                                        <div className="col-span-1 flex items-center">
                                            <Checkbox
                                                checked={selectedFiles.has(file.id)}
                                                onCheckedChange={() => toggleFileSelection(file.id)}
                                            />
                                        </div>
                                        <div className="col-span-5 sm:col-span-4 flex items-center gap-3 overflow-hidden">
                                            <div className="flex-shrink-0">
                                                {getFileIcon(file.mime_type, file.category, "h-5 w-5")}
                                            </div>
                                            <div className="min-w-0">
                                                <p className="font-medium truncate">{file.file_name}</p>
                                                <p className="text-xs text-muted-foreground truncate sm:hidden">
                                                    {formatSize(file.file_size)} • {formatDate(file.created_at)}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="col-span-3 sm:col-span-2">
                                            <span className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80 capitalize">
                                                {file.category}
                                            </span>
                                        </div>
                                        <div className="hidden sm:block col-span-2 text-sm text-muted-foreground">
                                            {formatSize(file.file_size)}
                                        </div>
                                        <div className="hidden sm:block col-span-2 text-sm text-muted-foreground">
                                            {formatDate(file.created_at)}
                                        </div>
                                        <div className="col-span-3 sm:col-span-1 flex justify-end">
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon" className="h-8 w-8">
                                                        <MoreVertical className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    <DropdownMenuItem onClick={() => handleDownload(file)} disabled={downloading === file.id}>
                                                        <Download className="mr-2 h-4 w-4" />
                                                        {downloading === file.id ? 'Decrypting...' : 'Download'}
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem className="text-red-600 focus:text-red-600" onClick={() => handleDelete(file.id)}>
                                                        <Trash2 className="mr-2 h-4 w-4" />
                                                        Delete
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                            {filteredFiles.map((file) => (
                                <Card key={file.id} className={`hover:shadow-md transition-all ${selectedFiles.has(file.id) ? 'ring-2 ring-primary' : ''}`}>
                                    <CardContent className="p-4 flex flex-col gap-4">
                                        <div className="flex items-start justify-between">
                                            <div className="flex items-center gap-2">
                                                <Checkbox
                                                    checked={selectedFiles.has(file.id)}
                                                    onCheckedChange={() => toggleFileSelection(file.id)}
                                                />
                                                <div className="p-2 bg-muted/50 rounded-lg">
                                                    {getFileIcon(file.mime_type, file.category)}
                                                </div>
                                            </div>
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon" className="h-8 w-8 -mt-1 -mr-2">
                                                        <MoreVertical className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    <DropdownMenuItem onClick={() => handleDownload(file)} disabled={downloading === file.id}>
                                                        <Download className="mr-2 h-4 w-4" />
                                                        {downloading === file.id ? 'Decrypting...' : 'Download'}
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem className="text-red-600 focus:text-red-600" onClick={() => handleDelete(file.id)}>
                                                        <Trash2 className="mr-2 h-4 w-4" />
                                                        Delete
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </div>

                                        <div>
                                            <h3 className="font-medium truncate" title={file.file_name}>{file.file_name}</h3>
                                            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                                                {file.description || "No description"}
                                            </p>
                                        </div>

                                        <div className="mt-auto pt-2 flex items-center justify-between text-xs text-muted-foreground border-t">
                                            <span>{formatSize(file.file_size)}</span>
                                            <span>{formatDate(file.created_at)}</span>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    )}
                </>
            )}

            {sharedFiles.length > 0 && (
                <div className="space-y-3">
                    <div>
                        <h2 className="text-lg font-semibold">Shared with you</h2>
                        <p className="text-sm text-muted-foreground">Files from vaults you have been granted access to. Keys stay on the server.</p>
                    </div>
                    <div className="rounded-md border bg-card divide-y">
                        {sharedFiles.map((file) => (
                            <div key={file.id} className="flex items-center justify-between gap-4 p-4">
                                <div className="min-w-0">
                                    <p className="font-medium truncate">{file.file_name}</p>
                                    <p className="text-xs text-muted-foreground">{formatSize(file.file_size)} • {formatDate(file.created_at)}</p>
                                </div>
                                <Button variant="outline" size="sm" onClick={() => handleDownload(file)} disabled={downloading === file.id}>
                                    <Download className="mr-2 h-4 w-4" />
                                    {downloading === file.id ? 'Downloading...' : 'Download'}
                                </Button>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    )
}
