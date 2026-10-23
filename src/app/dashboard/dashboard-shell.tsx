'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { LayoutDashboard, FolderLock, Heart, Settings, LogOut, Menu, Users, Activity, HardDrive, CreditCard } from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { logout } from '@/app/auth/actions'
import { PRODUCT_NAME } from '@/lib/product'

const navItems = [
    { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
    { href: '/dashboard/files', label: 'My Vault', icon: FolderLock },
    { href: '/dashboard/beneficiaries', label: 'Beneficiaries', icon: Users },
    { href: '/dashboard/memories', label: 'Memories', icon: Heart },
    { href: '/dashboard/activity', label: 'Activity', icon: Activity },
    { href: '/dashboard/storage', label: 'Storage', icon: HardDrive },
    { href: '/dashboard/billing', label: 'Billing', icon: CreditCard },
    { href: '/dashboard/settings', label: 'Settings', icon: Settings },
]

export interface DashboardBrand {
    name: string
    logoUrl: string | null
    color: string | null
}

function BrandMark({ brand }: { brand: DashboardBrand | null }) {
    const title = brand?.name || PRODUCT_NAME
    return (
        <Link href="/" className="flex items-center gap-2 font-semibold">
            {brand?.logoUrl ? (
                // Firm logos are public storage objects on a host configured at runtime.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={brand.logoUrl} alt="" className="h-6 w-6 object-contain" />
            ) : (
                <FolderLock className="h-6 w-6" />
            )}
            <span>{title}</span>
        </Link>
    )
}

export function DashboardShell({ children, brand }: { children: React.ReactNode; brand: DashboardBrand | null }) {
    const pathname = usePathname()
    const title = brand?.name || PRODUCT_NAME
    const style = brand?.color ? ({ '--primary': brand.color } as React.CSSProperties) : undefined

    return (
        <div className="flex min-h-screen w-full bg-gray-50 dark:bg-gray-900" style={style}>
            <aside className="hidden w-64 flex-col border-r bg-white dark:bg-gray-950 md:flex">
                <div className="flex h-14 items-center border-b px-6">
                    <BrandMark brand={brand} />
                </div>
                <nav className="flex-1 overflow-y-auto py-4">
                    <ul className="grid gap-1 px-2">
                        {navItems.map((item) => {
                            const Icon = item.icon
                            const isActive = pathname === item.href
                            return (
                                <li key={item.href}>
                                    <Link
                                        href={item.href}
                                        className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${isActive
                                            ? 'bg-gray-100 text-gray-900 dark:bg-gray-800 dark:text-gray-50'
                                            : 'text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-50'
                                            }`}
                                    >
                                        <Icon className="h-4 w-4" />
                                        {item.label}
                                    </Link>
                                </li>
                            )
                        })}
                    </ul>
                </nav>
                <div className="border-t p-4 space-y-2">
                    <div className="flex items-center gap-3 rounded-lg bg-gray-100 px-3 py-2 dark:bg-gray-800">
                        <Avatar className="h-9 w-9">
                            <AvatarImage src="/placeholder-user.jpg" alt="User" />
                            <AvatarFallback>JD</AvatarFallback>
                        </Avatar>
                        <div className="flex flex-col">
                            <span className="text-sm font-medium">John Doe</span>
                            <span className="text-xs text-gray-500 dark:text-gray-400">Pro Plan</span>
                        </div>
                    </div>
                    <form action={logout}>
                        <button type="submit" className={buttonVariants({ variant: 'ghost', className: 'w-full justify-start' })}>
                            <LogOut className="h-4 w-4" />
                            Log out
                        </button>
                    </form>
                </div>
            </aside>

            <div className="flex flex-1 flex-col">
                <header className="flex h-14 items-center gap-4 border-b bg-white px-6 dark:bg-gray-950 md:hidden">
                    <Sheet>
                        <SheetTrigger className={buttonVariants({ variant: 'ghost', size: 'icon', className: 'md:hidden' })}>
                            <Menu className="h-6 w-6" />
                            <span className="sr-only">Toggle navigation menu</span>
                        </SheetTrigger>
                        <SheetContent side="left" className="w-64 p-0">
                            <div className="flex h-14 items-center border-b px-6">
                                <BrandMark brand={brand} />
                            </div>
                            <nav className="flex-1 overflow-y-auto py-4">
                                <ul className="grid gap-1 px-2">
                                    {navItems.map((item) => {
                                        const Icon = item.icon
                                        const isActive = pathname === item.href
                                        return (
                                            <li key={item.href}>
                                                <Link
                                                    href={item.href}
                                                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${isActive
                                                        ? 'bg-gray-100 text-gray-900 dark:bg-gray-800 dark:text-gray-50'
                                                        : 'text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-gray-800 dark:hover:text-gray-50'
                                                        }`}
                                                >
                                                    <Icon className="h-4 w-4" />
                                                    {item.label}
                                                </Link>
                                            </li>
                                        )
                                    })}
                                </ul>
                            </nav>
                        </SheetContent>
                    </Sheet>
                    <div className="w-full flex-1">
                        <span className="font-semibold">{title}</span>
                    </div>
                    <DropdownMenu>
                        <DropdownMenuTrigger className={buttonVariants({ variant: 'ghost', size: 'icon', className: 'rounded-full' })}>
                            <Avatar className="h-8 w-8">
                                <AvatarImage src="/placeholder-user.jpg" alt="User" />
                                <AvatarFallback>JD</AvatarFallback>
                            </Avatar>
                            <span className="sr-only">Toggle user menu</span>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuLabel>My Account</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem>Settings</DropdownMenuItem>
                            <DropdownMenuItem>Support</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <form action={logout}>
                                <DropdownMenuItem asChild>
                                    <button className="w-full text-left text-red-600 focus:text-red-600">
                                        <LogOut className="mr-2 h-4 w-4" />
                                        Logout
                                    </button>
                                </DropdownMenuItem>
                            </form>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {children}
                    {brand && (
                        <p className="mt-8 text-sm text-muted-foreground">
                            Provided by {brand.name} · Powered by {PRODUCT_NAME}
                        </p>
                    )}
                </main>
            </div>
        </div>
    )
}
