# The SW6 Club

## Local Run

Build the deployable output, then run a static server from `dist/`:

```bash
npm run build
npx serve dist
```

## Safer Release Flow

Use the no-break runbook in `/Users/jackison/Documents/First Codex Project/Web Apps/docs/no-break-deploy.md`.

Quick check command:

```bash
npm run smoke
```

## Auth Gating Verification Checklist

1. Logged out:
   - Header shows only `Sign in` and `Sign up`.
   - `Edit profile` and `Sign out` are hidden.
   - Predict, Leagues, and The Concourse show the `Sign in to use this.` CTA card.
   - Page source does not contain `Admin Console`.

2. Logged in (non-admin):
   - Header shows `Edit profile` and `Sign out`.
   - Predict, Leagues, and The Concourse auth-gated UI is visible.
   - No `Admin Console` node exists in the DOM.

3. Logged in (admin allowlist):
   - `Admin Console` is rendered in Leagues and delete actions work.

## Admin Allowlist

Admin users are controlled in `/Users/jackison/Documents/First Codex Project/Web Apps/app.js` with:

- `ADMIN_EMAILS`

## V2 Rebuild Preview

A clean rebuild scaffold lives in `/Users/jackison/Documents/First Codex Project/Web Apps/v2`.

Run it locally with:

```bash
npm run v2:serve
```

Then open:

```text
http://localhost:5174
```

The V2 scaffold uses mock local data for now. The next step is wiring `/Users/jackison/Documents/First Codex Project/Web Apps/v2/src/data.js` to the clean Supabase schema.
