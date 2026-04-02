'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Plus, Eye, EyeOff, Copy, Trash2, Image, Video, Lock, Share2, Upload } from 'lucide-react'
import { toast } from 'sonner'

interface Password {
    id: string
    title: string
    username: string
    password: string
    url?: string
    category: 'social_media' | 'general'
    notes?: string
    created_at: string
}

interface Media {
    id: string
    file_name: string
    file_size: number
    mime_type: string
    storage_path: string
    description?: string
    created_at: string
}

export default function MemoriesPage() {
    const [passwords, setPasswords] = useState<Password[]>([])
    const [media, setMedia] = useState<Media[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [showPassword, setShowPassword] = useState<Record<string, boolean>>({})
    const [isAddPasswordOpen, setIsAddPasswordOpen] = useState(false)
    const [isUploadMediaOpen, setIsUploadMediaOpen] = useState(false)

    useEffect(() => {
        loadData()
    }, [])

    const loadData = async () => {
        setIsLoading(true)
        try {
            const supabase = createClient()
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) return

            // Load passwords from database (we'll create this table)
            const { data: passwordData } = await supabase
                .from('passwords')
                .select('*')
                .eq('user_id', user.id)
                .order('created_at', { ascending: false })

            if (passwordData) setPasswords(passwordData)

            // Load media files (photos/videos)
            const { data: mediaData } = await supabase
                .from('files')
                .select('*')
                .eq('user_id', user.id)
                .in('category', ['photos', 'videos'])
                .order('created_at', { ascending: false })

            if (mediaData) setMedia(mediaData)
        } catch (error) {
            console.error('Error loading memories:', error)
            toast.error('Failed to load memories')
        } finally {
            setIsLoading(false)
        }
    }

    const handleAddPassword = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        const formData = new FormData(e.currentTarget)
        const form = e.currentTarget

        try {
            const supabase = createClient()
            const { data: { user } } = await supabase.auth.getUser()
            if (!user) throw new Error('Not authenticated')

            const { error } = await supabase.from('passwords').insert({
                user_id: user.id,
                title: formData.get('title'),
                username: formData.get('username'),
                password: formData.get('password'),
                url: formData.get('url'),
                category: formData.get('category'),
                notes: formData.get('notes'),
            })

            if (error) throw error

            toast.success('Password saved successfully')
            form?.reset()
            setIsAddPasswordOpen(false)
            loadData()
        } catch (error) {
            console.error('Error saving password:', error)
            toast.error('Failed to save password')
        }
    }

    const handleDeletePassword = async (id: string) => {
        if (!confirm('Are you sure you want to delete this password?')) return

        try {
            const supabase = createClient()
            const { error } = await supabase.from('passwords').delete().eq('id', id)
            if (error) throw error

            toast.success('Password deleted')
            loadData()
        } catch (error) {
            console.error('Error deleting password:', error)
            toast.error('Failed to delete password')
        }
    }

    const copyToClipboard = (text: string, label: string) => {
        navigator.clipboard.writeText(text)
        toast.success(`${label} copied to clipboard`)
    }

    const togglePasswordVisibility = (id: string) => {
        setShowPassword(prev => ({ ...prev, [id]: !prev[id] }))
    }

    const socialMediaPasswords = passwords.filter(p => p.category === 'social_media')
    const generalPasswords = passwords.filter(p => p.category === 'general')

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">Memories</h1>
                    <p className="text-muted-foreground">
                        Store your precious memories, social media logins, and passwords
                    </p>
                </div>
            </div>

            <Tabs defaultValue="social" className="space-y-6">
                <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="social">
                        <Share2 className="mr-2 h-4 w-4" />
                        Social Media
                    </TabsTrigger>
                    <TabsTrigger value="passwords">
                        <Lock className="mr-2 h-4 w-4" />
                        Passwords
                    </TabsTrigger>
                    <TabsTrigger value="media">
                        <Image className="mr-2 h-4 w-4" />
                        Photos & Videos
                    </TabsTrigger>
                </TabsList>

                {/* Social Media Tab */}
                <TabsContent value="social" className="space-y-4">
                    <div className="flex justify-between items-center">
                        <p className="text-sm text-muted-foreground">
                            {socialMediaPasswords.length} social media account{socialMediaPasswords.length !== 1 ? 's' : ''} saved
                        </p>
                        <Dialog open={isAddPasswordOpen} onOpenChange={setIsAddPasswordOpen}>
                            <DialogTrigger asChild>
                                <Button>
                                    <Plus className="mr-2 h-4 w-4" />
                                    Add Social Media Login
                                </Button>
                            </DialogTrigger>
                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>Add Social Media Login</DialogTitle>
                                    <DialogDescription>
                                        Store your social media credentials securely
                                    </DialogDescription>
                                </DialogHeader>
                                <form onSubmit={handleAddPassword} className="space-y-4">
                                    <input type="hidden" name="category" value="social_media" />
                                    <div className="space-y-2">
                                        <Label htmlFor="title">Platform Name</Label>
                                        <Input id="title" name="title" placeholder="Facebook, Instagram, Twitter..." required />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="username">Username/Email</Label>
                                        <Input id="username" name="username" placeholder="your@email.com" required />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="password">Password</Label>
                                        <Input id="password" name="password" type="password" required />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="url">URL (Optional)</Label>
                                        <Input id="url" name="url" type="url" placeholder="https://..." />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="notes">Notes (Optional)</Label>
                                        <Input id="notes" name="notes" placeholder="Additional information..." />
                                    </div>
                                    <Button type="submit" className="w-full">Save Login</Button>
                                </form>
                            </DialogContent>
                        </Dialog>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {socialMediaPasswords.map((pwd) => (
                            <Card key={pwd.id}>
                                <CardHeader>
                                    <CardTitle className="flex items-center justify-between">
                                        <span>{pwd.title}</span>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => handleDeletePassword(pwd.id)}
                                        >
                                            <Trash2 className="h-4 w-4 text-destructive" />
                                        </Button>
                                    </CardTitle>
                                    {pwd.url && (
                                        <CardDescription className="truncate">{pwd.url}</CardDescription>
                                    )}
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    <div className="space-y-1">
                                        <Label className="text-xs text-muted-foreground">Username</Label>
                                        <div className="flex items-center gap-2">
                                            <Input value={pwd.username} readOnly className="text-sm" />
                                            <Button
                                                variant="outline"
                                                size="icon"
                                                onClick={() => copyToClipboard(pwd.username, 'Username')}
                                            >
                                                <Copy className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </div>
                                    <div className="space-y-1">
                                        <Label className="text-xs text-muted-foreground">Password</Label>
                                        <div className="flex items-center gap-2">
                                            <Input
                                                type={showPassword[pwd.id] ? 'text' : 'password'}
                                                value={pwd.password}
                                                readOnly
                                                className="text-sm"
                                            />
                                            <Button
                                                variant="outline"
                                                size="icon"
                                                onClick={() => togglePasswordVisibility(pwd.id)}
                                            >
                                                {showPassword[pwd.id] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                            </Button>
                                            <Button
                                                variant="outline"
                                                size="icon"
                                                onClick={() => copyToClipboard(pwd.password, 'Password')}
                                            >
                                                <Copy className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </div>
                                    {pwd.notes && (
                                        <div className="space-y-1">
                                            <Label className="text-xs text-muted-foreground">Notes</Label>
                                            <p className="text-sm">{pwd.notes}</p>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        ))}
                    </div>

                    {socialMediaPasswords.length === 0 && (
                        <Card>
                            <CardContent className="flex flex-col items-center justify-center py-12">
                                <Share2 className="h-12 w-12 text-muted-foreground mb-4" />
                                <p className="text-muted-foreground text-center">
                                    No social media logins saved yet.
                                    <br />
                                    Click "Add Social Media Login" to get started.
                                </p>
                            </CardContent>
                        </Card>
                    )}
                </TabsContent>

                {/* Passwords Tab */}
                <TabsContent value="passwords" className="space-y-4">
                    <div className="flex justify-between items-center">
                        <p className="text-sm text-muted-foreground">
                            {generalPasswords.length} password{generalPasswords.length !== 1 ? 's' : ''} saved
                        </p>
                        <Dialog>
                            <DialogTrigger asChild>
                                <Button>
                                    <Plus className="mr-2 h-4 w-4" />
                                    Add Password
                                </Button>
                            </DialogTrigger>
                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>Add Password</DialogTitle>
                                    <DialogDescription>
                                        Store any password securely
                                    </DialogDescription>
                                </DialogHeader>
                                <form onSubmit={handleAddPassword} className="space-y-4">
                                    <input type="hidden" name="category" value="general" />
                                    <div className="space-y-2">
                                        <Label htmlFor="title-gen">Service Name</Label>
                                        <Input id="title-gen" name="title" placeholder="Netflix, Bank, Email..." required />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="username-gen">Username/Email</Label>
                                        <Input id="username-gen" name="username" placeholder="your@email.com" required />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="password-gen">Password</Label>
                                        <Input id="password-gen" name="password" type="password" required />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="url-gen">URL (Optional)</Label>
                                        <Input id="url-gen" name="url" type="url" placeholder="https://..." />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="notes-gen">Notes (Optional)</Label>
                                        <Input id="notes-gen" name="notes" placeholder="Additional information..." />
                                    </div>
                                    <Button type="submit" className="w-full">Save Password</Button>
                                </form>
                            </DialogContent>
                        </Dialog>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {generalPasswords.map((pwd) => (
                            <Card key={pwd.id}>
                                <CardHeader>
                                    <CardTitle className="flex items-center justify-between">
                                        <span>{pwd.title}</span>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => handleDeletePassword(pwd.id)}
                                        >
                                            <Trash2 className="h-4 w-4 text-destructive" />
                                        </Button>
                                    </CardTitle>
                                    {pwd.url && (
                                        <CardDescription className="truncate">{pwd.url}</CardDescription>
                                    )}
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    <div className="space-y-1">
                                        <Label className="text-xs text-muted-foreground">Username</Label>
                                        <div className="flex items-center gap-2">
                                            <Input value={pwd.username} readOnly className="text-sm" />
                                            <Button
                                                variant="outline"
                                                size="icon"
                                                onClick={() => copyToClipboard(pwd.username, 'Username')}
                                            >
                                                <Copy className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </div>
                                    <div className="space-y-1">
                                        <Label className="text-xs text-muted-foreground">Password</Label>
                                        <div className="flex items-center gap-2">
                                            <Input
                                                type={showPassword[pwd.id] ? 'text' : 'password'}
                                                value={pwd.password}
                                                readOnly
                                                className="text-sm"
                                            />
                                            <Button
                                                variant="outline"
                                                size="icon"
                                                onClick={() => togglePasswordVisibility(pwd.id)}
                                            >
                                                {showPassword[pwd.id] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                            </Button>
                                            <Button
                                                variant="outline"
                                                size="icon"
                                                onClick={() => copyToClipboard(pwd.password, 'Password')}
                                            >
                                                <Copy className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </div>
                                    {pwd.notes && (
                                        <div className="space-y-1">
                                            <Label className="text-xs text-muted-foreground">Notes</Label>
                                            <p className="text-sm">{pwd.notes}</p>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        ))}
                    </div>

                    {generalPasswords.length === 0 && (
                        <Card>
                            <CardContent className="flex flex-col items-center justify-center py-12">
                                <Lock className="h-12 w-12 text-muted-foreground mb-4" />
                                <p className="text-muted-foreground text-center">
                                    No passwords saved yet.
                                    <br />
                                    Click "Add Password" to get started.
                                </p>
                            </CardContent>
                        </Card>
                    )}
                </TabsContent>

                {/* Photos & Videos Tab */}
                <TabsContent value="media" className="space-y-4">
                    <div className="flex justify-between items-center">
                        <p className="text-sm text-muted-foreground">
                            {media.length} photo{media.length !== 1 ? 's' : ''} and video{media.length !== 1 ? 's' : ''} saved
                        </p>
                        <Button onClick={() => {
                            // Trigger file upload dialog
                            const fileInput = document.createElement('input')
                            fileInput.type = 'file'
                            fileInput.accept = 'image/*,video/*'
                            fileInput.multiple = true
                            fileInput.onchange = async (e) => {
                                const files = (e.target as HTMLInputElement).files
                                if (files) {
                                    toast.info('Upload feature coming soon! Use the Files page to upload media.')
                                }
                            }
                            fileInput.click()
                        }}>
                            <Upload className="mr-2 h-4 w-4" />
                            Upload Media
                        </Button>
                    </div>

                    <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-4">
                        {media.map((item) => (
                            <Card key={item.id} className="overflow-hidden">
                                <div className="aspect-square bg-muted flex items-center justify-center">
                                    {item.mime_type.startsWith('image/') ? (
                                        <Image className="h-12 w-12 text-muted-foreground" />
                                    ) : (
                                        <Video className="h-12 w-12 text-muted-foreground" />
                                    )}
                                </div>
                                <CardContent className="p-3">
                                    <p className="text-sm font-medium truncate">{item.file_name}</p>
                                    <p className="text-xs text-muted-foreground">
                                        {(item.file_size / 1024 / 1024).toFixed(2)} MB
                                    </p>
                                </CardContent>
                            </Card>
                        ))}
                    </div>

                    {media.length === 0 && (
                        <Card>
                            <CardContent className="flex flex-col items-center justify-center py-12">
                                <Image className="h-12 w-12 text-muted-foreground mb-4" />
                                <p className="text-muted-foreground text-center">
                                    No photos or videos yet.
                                    <br />
                                    Upload media files from the Files page and categorize them as "Photos" or "Videos".
                                </p>
                            </CardContent>
                        </Card>
                    )}
                </TabsContent>
            </Tabs>
        </div>
    )
}
