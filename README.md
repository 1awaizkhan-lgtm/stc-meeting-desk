# Story Time Chess Meeting Desk, Version 4 (Vercel)

Static site with a password gate. Contains confidential client material: keep the Git repository private.

## Deploy

1. In this folder run `npx vercel` and accept the defaults (creates the project).
2. Set the sign-in:
   `npx vercel env add DESK_USER production` then `npx vercel env add DESK_PASS production`
3. Run `npx vercel --prod`.

Or push the folder to a private GitHub repository, import it at vercel.com/new (Framework: Other), add the two
environment variables, and deploy.

Until both variables are set the site answers "Locked" on every page.

## What differs from the Claude artifact

- Downloads use the browser directly.
- The Ask panel answers by searching the brief; the live assistant only runs inside Claude.
- Checklist ticks, inputs and deferred questions are stored per browser.
