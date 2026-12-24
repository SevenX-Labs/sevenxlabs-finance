This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
# sevenxlabs-finance

## Authentication setup

Sign-in uses Supabase Auth: passkeys first, email link as fallback, and a TOTP
code for the Workspace vault.

1. **Database** – create the tables and turn on Row Level Security. Do this
   before the anon key reaches a browser: without RLS that key can read and
   delete every table through Supabase's Data API.

   ```bash
   npx prisma db execute --file prisma/sql/auth-settings.sql
   ```

2. **Supabase → Authentication**
   - *Passkeys*: enable; RP ID `sevenxlabs.in`, display name `SevenX Finance`,
     origins `https://app.sevenxlabs.in`. Changing the RP ID later
     invalidates every registered passkey.
   - *URL Configuration*: site URL `https://app.sevenxlabs.in`, redirect URL
     `https://app.sevenxlabs.in/auth/callback`.
   - *Providers → Email*: keep **Confirm email** on. Access is granted by email
     address, so addresses must be verified.
   - *Multi-Factor*: enable TOTP.

3. **Environment** – see `.env.example`. `ALLOWED_EMAILS` decides who gets in;
   if it is empty, nobody does. Changing `VAULT_SECRET` makes saved vault
   passwords unreadable and backup codes invalid.

4. **Admin device** – run this *before* deploying code that uses it, or every
   API route fails on the missing column:

   ```bash
   npx prisma db execute --file prisma/sql/admin-devices.sql
   ```

   Set `ADMIN_PIN` (6 digits). The first device to enter it under Settings →
   Admin becomes the only admin device: it sees every device of every user, can
   sign them out, and can hand the role over. Removing a device signs it out;
   to keep someone out, also take them off `ALLOWED_EMAILS`.

   Lost the admin device? Set `FORCE_ADMIN_RESET=true`, redeploy, enter the PIN
   on the new device, then **remove the variable and redeploy**. While it is
   set, anyone signed in who knows the PIN can take the role.

Passkeys are bound to the RP ID, so they don't work on `localhost` or on Vercel
preview URLs with these settings. Use the email link there (add the URL to the
redirect list), or a separate Supabase project with RP ID `localhost`.

Every API route must start with `authorize()` from `lib/auth/guard.ts`.
`proxy.ts` only does a first pass. The exception is the client portal: its
public routes use `clientRoute()` from `lib/portal-auth.ts`, which checks the
client's session, and its admin routes use `adminRoute()`, which calls
`authorize()`.

## Client portal

Gives each client (a Workspace collection) a page with live payments, deliverables,
files, requests and messages. Managed in
Workspace → Portals.

1. **Database and file bucket** – run this *before* deploying the code:

   ```bash
   npx prisma db execute --file prisma/sql/client-portal.sql
   ```

2. **Environment** – set `SUPABASE_SERVICE_ROLE_KEY` to allow file uploads.
   Without it the portal works, but file inputs are hidden.

3. **Payment details** – fill in Workspace → Portals → Payment details. They appear on the
   portals created by that user; without them there is no Pay Now button.

4. **Email (optional)** – set `RESEND_API_KEY` and `RESEND_FROM` (an address on a
   domain verified with Resend) to email clients their link, replies, files,
   deliverables, request updates, payment reminders and receipts. Set
   `ADMIN_NOTIFY_EMAIL` to be told when a client does something in their portal.
   Without these nothing is sent, and everything else works.

5. **Browser notifications (optional)** – run `npx web-push generate-vapid-keys`
   and set `NEXT_PUBLIC_VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`. The public key
   is built into the page, so redeploy after setting it.

Clients can attach up to 10 files to a request by choosing, dropping or pasting
them. A list pasted into an item becomes one item per line. With a file attached,
the title and items are optional. They can also record a voice note of up to 30
seconds, or speak to type in Hinglish, Hindi or English. Speak-to-type uses the
browser's own speech service, which Brave and Firefox do not offer.

A portal lives at `/portal/<slug>`. The slug can be guessed and grants nothing.
The admin shares a link with a secret `?key=`; whoever opens it first chooses the
email and password, and the key stops working. The admin is told by email. From then on the link asks for the
password only, or for the email too on a device that has not logged in before.

Passwords are at least 4 digits, 4 letters, or 6 mixed characters, and are stored
as salted scrypt hashes. Because they can be this short, tries are limited: 5 per
visitor every 15 minutes and 30 a day over all new devices, with a separate
allowance for devices that logged in before. With "Remember me" a login lasts 30
days; without it, it is for one browser tab and at most 12 hours. Resetting the
login or changing the password logs everyone out.
