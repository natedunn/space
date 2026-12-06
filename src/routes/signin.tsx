import { useOauth, useSignInWithGithub } from '@convex-dev/auth/methods/github/react'
import { Navigate, createFileRoute } from '@tanstack/react-router'
import { useConvexAuth } from 'convex/react'
import { ConvexError } from 'convex/values'
import { useState } from 'react'
import { api } from '../../convex/_generated/api'
import { Button } from '../components/ui/button'

export const Route = createFileRoute('/signin')({
  component: SignInPage,
})

function SignInPage() {
  const { isLoading, isAuthenticated } = useConvexAuth()
  const { signIn } = useSignInWithGithub(api.auth)
  const { flowError } = useOauth()
  const [startFailed, setStartFailed] = useState(false)

  async function handleSignIn() {
    setStartFailed(false)
    const result = await signIn()
    if (result.status === 'error') {
      console.error('Could not start GitHub sign-in', result.userError.cause)
      setStartFailed(true)
    }
  }

  if (isAuthenticated) {
    return <Navigate to="/cms" replace />
  }

  const error = startFailed
    ? 'Could not reach GitHub. Try again.'
    : flowError?.error === 'OTHER_ERROR' && isNotOwner(flowError.cause)
      ? 'This GitHub account is not allowed to sign in.'
      : flowError && flowError.error !== 'ACCESS_DENIED'
        ? 'Sign-in did not complete. Try again.'
        : null

  return (
    <main className="mx-auto flex max-w-sm flex-col px-4 pt-24 pb-16">
      <h1 className="text-2xl font-semibold text-foreground">Sign in</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        The CMS is private to the site owner.
      </p>

      <div className="mt-8 space-y-4">
        {error ? <p className="text-sm text-red-600">{error}</p> : null}

        <Button
          className="w-full"
          disabled={isLoading}
          onClick={() => void handleSignIn()}
        >
          {isLoading ? 'Signing in...' : 'Continue with GitHub'}
        </Button>
      </div>
    </main>
  )
}

/** The backend turned the sign-in down in convex/lib/owner.ts. */
function isNotOwner(cause: unknown) {
  return (
    cause instanceof ConvexError &&
    (cause.data as { code?: unknown } | null)?.code === 'NOT_OWNER'
  )
}
