import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { isPublicSignInPath } from '@/lib/auth/redirect'
import { isFirmAppPath } from '@/lib/firms/paths'
import { isInviteToken } from '@/lib/vault/tokens'

export async function updateSession(request: NextRequest) {
    let response = NextResponse.next({
        request: {
            headers: request.headers,
        },
    })

    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {
                getAll() {
                    return request.cookies.getAll()
                },
                setAll(cookiesToSet) {
                    cookiesToSet.forEach(({ name, value, options }) => {
                        request.cookies.set(name, value)
                    })
                    response = NextResponse.next({
                        request,
                    })
                    cookiesToSet.forEach(({ name, value, options }) =>
                        response.cookies.set(name, value, options)
                    )
                },
            },
        }
    )

    let user = null
    try {
        const { data } = await supabase.auth.getUser()
        user = data?.user ?? null
    } catch {
        // getUser() can throw when no valid auth cookies are present.
        // Treat any error as "unauthenticated".
        user = null
    }

    // Protected routes pattern
    const pathname = request.nextUrl.pathname
    if ((pathname.startsWith('/dashboard') || isFirmAppPath(pathname)) && !user) {
        return NextResponse.redirect(new URL('/login', request.url))
    }

    const firmInvite = request.nextUrl.searchParams.get('firm_invite')
    if (isPublicSignInPath(pathname) && firmInvite) {
        if (!isInviteToken(firmInvite)) {
            return NextResponse.redirect(new URL('/invite/firm-invalid', request.url))
        }
        if (user) {
            const acceptUrl = new URL('/invite/firm', request.url)
            acceptUrl.searchParams.set('firm_invite', firmInvite)
            return NextResponse.redirect(acceptUrl)
        }
        const { data, error } = await supabase.rpc('firm_invite_is_open', { p_token: firmInvite })
        if (error || data !== true) {
            return NextResponse.redirect(new URL('/invite/firm-invalid', request.url))
        }
    }

    // Signed-in visitors leave /login and /signup.
    // /reset-password and /update-password stay reachable, including a recovery session.
    // An invite token is accepted on the server before the dashboard loads.
    if (isPublicSignInPath(pathname) && user) {
        const invite = request.nextUrl.searchParams.get('invite')
        if (isInviteToken(invite)) {
            const acceptUrl = new URL('/invite/accept', request.url)
            acceptUrl.searchParams.set('invite', invite)
            return NextResponse.redirect(acceptUrl)
        }
        return NextResponse.redirect(new URL('/dashboard', request.url))
    }

    return response
}
