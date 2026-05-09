import '../styles/globals.css'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/router'
import Cookies from 'js-cookie'

export default function App({ Component, pageProps }) {
  const router = useRouter()
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Check authentication status
    const token = Cookies.get('token')
    const userJson = localStorage.getItem('user')
    const user = userJson ? JSON.parse(userJson) : null

    const publicPaths = ['/', '/login']
    const path = router.pathname

    if (token && user) {
      // User is logged in
      if (publicPaths.includes(path)) {
        // Prevent logged in users from visiting landing/login
        if (user.role === 'admin' || user.role === 'superadmin') {
          router.replace('/admin')
        } else {
          // If it's a regular user, we might need a default bank or profile page
          // For now, if they have an active session, let's keep them in the app
          // If we can't determine where they should be, we might just let them stay 
          // but usually they belong in /bank/[id]
          // If they try to go back to login, we redirect to their last known bank or admin
          const lastBankId = localStorage.getItem('lastBankId')
          if (lastBankId) {
            router.replace(`/bank/${lastBankId}`)
          } else if (user.role !== 'admin') {
            // Default fallback if no bank context
            // router.replace('/')
          }
        }
      }
    } else {
      // User is NOT logged in
      if (!publicPaths.includes(path)) {
        // Prevent unauthenticated users from visiting protected routes
        router.replace('/login')
      }
    }
    setLoading(false)
  }, [router.pathname])

  // Prevent flicker while checking auth
  if (loading && !['/', '/login'].includes(router.pathname)) {
    return <div className="min-h-screen bg-[var(--color-deep-onyx)] flex items-center justify-center text-white font-mono">AUTHENTICATING...</div>
  }

  return <Component {...pageProps} />
}
