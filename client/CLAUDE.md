# client/ — Next.js 16 + Better Auth notes

Loaded when working under `client/`. Repo-wide rules are in the root `CLAUDE.md`; Next.js 16 API changes are in `AGENTS.md`.

- `client/lib/`:
  - `auth-client.js`: `authClient`, `signIn`, `signUp`, `signOut`, `useSession`, `organization`.
  - `api.js`: `api.get/post/put/patch/delete`. It throws `ApiError {status, code, message, details}`, and `isClientError()` tells you if it's a 4xx.
  - `permissions.js`: mirrors the server map, so keep the two in sync.
  - `nav.js`, `utils.js` (`cn`).
- UI kit is in `client/components/ui/`, re-exported from `index.js`. `Button`/`buttonVariants` are server-safe for styling `<Link>`. `Dialog` (native `<dialog>`) and `Providers` are client components.
- Auth calls go to the website's own origin (`/api/auth`, proxied to Express). Only call auth from client effects or event handlers, never during server rendering.
- **cacheComponents is on:**
  - `useParams` and `useSearchParams` suspend while the page is prerendered, so wrap their components in `<Suspense>` or the build fails.
  - Up to 3 visited routes stay mounted but hidden. Menus and popovers must close when their route is hidden (`Dialog` already does).
- TanStack Query: no retry on 4xx. Shared hooks and keys are in `client/lib/queries.js` (`useMyGyms`, `useGym`, `queryKeys`).
- `RequireAuth` (`client/components/require-auth.js`) sends signed-out users to `/sign-in?next=...`. Post-auth redirects go through `safeNext` (`components/auth/auth-helpers.js`), so only same-site paths are allowed.
- **Gym workspace pages (`/g/[gymSlug]/*`):**
  - The layout always renders `{children}`, as Next 16 instant navigation requires.
  - **Every page must wrap its content in `<GymPage>`** (`components/shell/`), which handles auth, loading, not-found and errors.
  - Use `useCurrentGym()` for the gym, role and `hasCapability()`, and `RequireCapability`/`NoAccess` for restricted pages.
- Client unit tests: `client/lib/__tests__/*.test.mjs` and `client/components/**/__tests__/*.test.mjs` (`node --test`, so use relative imports, not `@/`). Root `npm test` runs server and client tests.
- Sign out with `useSignOut()` (`components/shell/use-sign-out.js`). It does a full reload to `/sign-in`, because Better Auth's session store stays stale briefly after `signOut()`.
- Invitation ids are 32-character random strings, not ObjectIds. `cancelPendingInvitationsOnReInvite` is on, so re-inviting an email replaces its pending invitation.
