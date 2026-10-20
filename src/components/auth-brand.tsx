import { FolderLock } from 'lucide-react'

export interface AuthBrandInfo {
    name: string
    logoUrl: string | null
    color: string | null
}

export function AuthBrand({ brand }: { brand: AuthBrandInfo | null }) {
    if (!brand) {
        return (
            <div className="mb-4 flex justify-center">
                <div className="rounded-full bg-primary/10 p-3">
                    <FolderLock className="h-8 w-8 text-primary" />
                </div>
            </div>
        )
    }

    return (
        <div className="mb-4 text-center">
            {brand.logoUrl ? (
                // Firm logos are public storage objects on a host configured at runtime.
                // eslint-disable-next-line @next/next/no-img-element
                <img src={brand.logoUrl} alt="" className="mx-auto mb-3 h-12 max-w-[12rem] object-contain" />
            ) : (
                <div className="mb-3 flex justify-center">
                    <div className="rounded-full bg-primary/10 p-3">
                        <FolderLock className="h-8 w-8 text-primary" />
                    </div>
                </div>
            )}
            <p className="text-lg font-semibold">{brand.name}</p>
        </div>
    )
}

export function authBrandStyle(brand: AuthBrandInfo | null): React.CSSProperties | undefined {
    if (!brand?.color) return undefined
    return { '--primary': brand.color } as React.CSSProperties
}
