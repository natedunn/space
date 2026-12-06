import { useAuthActions } from '@convex-dev/auth/react'
import { Link } from '@tanstack/react-router'
import { useConvexAuth } from 'convex/react'
import { ThemeToggle } from './ThemeToggle'
import { Button } from './ui/button'

export default function Header() {
  const { isLoading, isAuthenticated } = useConvexAuth()
  const { signOut } = useAuthActions()

  return (
    <header className="px-4">
      <nav className="mx-auto flex max-w-5xl items-center justify-between py-3">
        <div className="flex items-center gap-6">
          <Link to="/" className="text-sm font-semibold tracking-tight hover:no-underline">
            nate.space
          </Link>
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <Link
              to="/"
              className="hover:text-foreground hover:no-underline"
              activeProps={{ className: 'text-foreground' }}
            >
              Home
            </Link>
            <Link
              to="/cms"
              className="hover:text-foreground hover:no-underline"
              activeProps={{ className: 'text-foreground' }}
            >
              CMS
            </Link>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          {isAuthenticated ? (
            <Button variant="ghost" size="sm" onClick={() => void signOut()}>
              Sign out
            </Button>
          ) : isLoading ? null : (
            <Button variant="ghost" size="sm" render={<Link to="/signin" />}>
              Sign in
            </Button>
          )}
        </div>
      </nav>
    </header>
  )
}
