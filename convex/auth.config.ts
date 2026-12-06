import type { AuthConfig } from 'convex/server'
import { convexAuthProvider } from '@convex-dev/auth/server'

// Access tokens are signed with the deployment's own key, so there is no
// signing material to manage.
export default {
  providers: [convexAuthProvider()],
} satisfies AuthConfig
