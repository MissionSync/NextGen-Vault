'use client'

import { useState, useCallback } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Upload, FileIcon, X, Loader2 } from 'lucide-react'
import { useDropzone } from 'react-dropzone'
import { uploadFile } from '@/app/vault/files'

interface UploadDialogProps {
    onUploadComplete?: () => void
    children?: React.ReactNode
}

// ...

export function UploadDialog({ onUploadComplete, children }: UploadDialogProps) {
    const [open, setOpen] = useState(false)
    const [files, setFiles] = useState<File[]>([])
    const [uploading, setUploading] = useState(false)
    const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({})
    const [description, setDescription] = useState('')
    const [category, setCategory] = useState('documents')

    const onDrop = useCallback((acceptedFiles: File[]) => {
        setFiles(prev => [...prev, ...acceptedFiles])
    }, [])

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        multiple: true
    })

    const removeFile = (index: number) => {
        setFiles(prev => prev.filter((_, i) => i !== index))
    }

    const handleUpload = async () => {
        if (files.length === 0) return

        setUploading(true)

        try {
            for (const file of files) {
                const body = new FormData()
                body.set('file', file)
                body.set('description', description)
                body.set('category', category)
                await uploadFile(body)
                setUploadProgress(prev => ({ ...prev, [file.name]: 100 }))
            }

            // Reset state
            setFiles([])
            setDescription('')
            setCategory('documents')
            setUploadProgress({})
            setOpen(false)

            // Notify parent
            onUploadComplete?.()
        } catch (error) {
            console.error('Upload error:', error)
            alert(error instanceof Error ? error.message : 'Failed to upload files. Please try again.')
        } finally {
            setUploading(false)
        }
    }

    const formatFileSize = (bytes: number) => {
        if (bytes === 0) return '0 Bytes'
        const k = 1024
        const sizes = ['Bytes', 'KB', 'MB', 'GB']
        const i = Math.floor(Math.log(bytes) / Math.log(k))
        return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i]
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger className={buttonVariants()}>
                {children || 'Upload Files'}
            </DialogTrigger>
            <DialogContent className="sm:max-w-[600px]">
                <DialogHeader>
                    <DialogTitle>Upload to Vault</DialogTitle>
                    <DialogDescription>
                        Files are encrypted on the server before they are stored. Encryption keys are not sent to the browser.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                    {/* Dropzone */}
                    <div
                        {...getRootProps()}
                        className={`
                            border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-all
                            ${isDragActive
                                ? 'border-primary bg-primary/5'
                                : 'border-gray-300 hover:border-primary/50 hover:bg-gray-50 dark:hover:bg-gray-900'
                            }
                        `}
                    >
                        <input {...getInputProps()} />
                        <Upload className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                        {isDragActive ? (
                            <p className="text-sm text-primary font-medium">Drop files here...</p>
                        ) : (
                            <>
                                <p className="text-sm font-medium mb-1">
                                    Drag & drop files here, or click to select
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    Documents, photos, video, audio, and archives up to 50 MB
                                </p>
                            </>
                        )}
                    </div>

                    {/* File List */}
                    {files.length > 0 && (
                        <div className="space-y-2 max-h-[200px] overflow-y-auto">
                            {files.map((file, index) => (
                                <div
                                    key={index}
                                    className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-900 rounded-lg"
                                >
                                    <div className="flex items-center gap-3 flex-1 min-w-0">
                                        <FileIcon className="h-5 w-5 text-gray-500 flex-shrink-0" />
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-medium truncate">{file.name}</p>
                                            <p className="text-xs text-muted-foreground">
                                                {formatFileSize(file.size)}
                                            </p>
                                        </div>
                                    </div>
                                    {uploading ? (
                                        <div className="flex items-center gap-2">
                                            <span className="text-xs text-muted-foreground">
                                                {uploadProgress[file.name] || 0}%
                                            </span>
                                            <Loader2 className="h-4 w-4 animate-spin text-primary" />
                                        </div>
                                    ) : (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => removeFile(index)}
                                            className="h-6 w-6 p-0"
                                        >
                                            <X className="h-4 w-4" />
                                        </Button>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Metadata */}
                    <div className="space-y-3">
                        <div className="space-y-2">
                            <Label htmlFor="category">Category</Label>
                            <select
                                id="category"
                                value={category}
                                onChange={(e) => setCategory(e.target.value)}
                                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                disabled={uploading}
                            >
                                <option value="documents">Documents</option>
                                <option value="photos">Photos & Videos</option>
                                <option value="passwords">Passwords</option>
                                <option value="financial">Financial</option>
                                <option value="medical">Medical</option>
                                <option value="other">Other</option>
                            </select>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="description">Description (Optional)</Label>
                            <Input
                                id="description"
                                placeholder="Add a note about these files..."
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                disabled={uploading}
                            />
                        </div>
                    </div>

                    {/* Actions */}
                    <div className="flex justify-end gap-2 pt-4">
                        <Button
                            variant="outline"
                            onClick={() => setOpen(false)}
                            disabled={uploading}
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={handleUpload}
                            disabled={files.length === 0 || uploading}
                        >
                            {uploading ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Uploading...
                                </>
                            ) : (
                                <>
                                    <Upload className="mr-2 h-4 w-4" />
                                    Upload {files.length > 0 && `(${files.length})`}
                                </>
                            )}
                        </Button>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    )
}
