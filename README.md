# UniConnect

A student campus platform for COER University, built with Next.js 14, TypeScript, Tailwind CSS, and Supabase.

## Start locally

1. Install Node.js 20 LTS (includes npm) from https://nodejs.org/.
2. Open a VS Code terminal in this `uniconnect` folder.
3. Run `npm install`.
4. Copy `.env.example` to `.env.local` with `Copy-Item .env.example .env.local` in PowerShell.
5. Run `npm run dev` and open http://localhost:3000.

Sign-in and live campus feeds require Supabase credentials. Without them, the app explains that the service is not configured instead of presenting invented live records. Run `npm run lint`, `npm run typecheck`, and `npm run build` after changes and before deployment, and validate live Supabase flows with separate student and admin accounts.

## Supabase setup

1. Create a Supabase project, then copy the Project URL and anon/public key into `.env.local` as `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
2. Apply `001_core_schema.sql` through `009_admin_workflows.sql` in numeric order using the Supabase SQL editor or CLI.
3. In Supabase Auth, enable the email provider and add `http://localhost:3000/auth/callback` plus the deployed `/auth/callback` URL to the allowed redirect URLs.
4. Configure the **Confirm sign up** email template to include `{{ .Token }}` for numeric registration verification. Configure the **Reset Password** template to use `{{ .ConfirmationURL }}` for account recovery.
5. Restart `npm run dev`, register a test student with their name, verify the email code, create a password, then test password sign-in and password recovery alongside profile editing/activity, complaint submission/tracking, lost-item posting, and the private evidence upload endpoint.
6. Confirm the official COER student email domain with the university before restricting registration. The supplied brief lists both `@coeruniversity.ac.in` and `@coer.ac.in`; neither is enforced by this starter.
7. Provision the first admin only with a trusted server-side Supabase Admin API process that sets `app_metadata.role` to `admin`. Never use client-editable `user_metadata` for roles. No admin bootstrap utility is included yet.
8. Test every RLS policy using separate student and admin accounts before entering real campus data.

Authenticated API and middleware requests verify JWT claims with Supabase `getClaims()` before querying the database. Projects using asymmetric JWT signing keys can verify claims locally after the signing keys are cached, avoiding an Auth-server lookup on each request; legacy symmetric signing keys still require remote verification.

### Email OTP troubleshooting

- New registrations verify with a numeric email OTP, then set a password. Subsequent sign-ins use the email and password; existing passwordless accounts can set one through the recovery flow.
- Password recovery returns through `/auth/callback` to `/set-password`. Keep the Reset Password template's `{{ .ConfirmationURL }}` and allow the local and deployed callback URLs in Supabase Auth.
- Registration collects a display name; the verified email is read from Supabase Auth. Students can add their roll number, department, and year on `/profile`; the page shows their own activity through the authenticated `get_my_profile_activity()` function.
- For numeric codes, include `{{ .Token }}` in the **Confirm sign up** template.
- Supabase's shared test SMTP only delivers to project-team email addresses and is currently limited to about two emails per hour. Use a project-team address for testing, or configure custom SMTP in **Authentication > SMTP Settings** to deliver to student addresses.
- Check Spam/Junk/Promotions, the recipient address, Auth email-provider settings, SMTP configuration, and provider rate limits. The app cannot deliver email if Supabase's provider or SMTP service is not configured or is rejecting messages.
- Allow the local and deployed callback URLs in Supabase Auth redirect settings. Never put SMTP credentials or service-role keys in client-side environment variables.

## Included routes

- `/` Student campus dashboard
- `/community` Help and collaboration board
- `/safety` Anonymous complaint information and tracking entry point
- `/lost-found` Lost and found board
- `/notices` Campus notices
- `/support` Counselling and career support hub
- `/admin` Administrator dashboard with complaint, community, and support queues
- `/login` Password sign-in and email-verified registration
- `/forgot-password` Request a password recovery link
- `/set-password` Create or reset a password after verification/recovery
- `/profile` Private student profile, campus details, and recent activity
- `/community/new` Create a community help or collaboration post
- `/safety/new` Submit a concern
- `/safety/track` Check a concern status
- `/lost-found/new` Post a lost or found item
- `/support/new` Submit a private counselling or career support request
- `/accommodation/new` Submit a listing for campus verification
- `/market/new` List a student marketplace item
- `/notices/new` Publish or save a campus notice (authorized staff only)

## Feature status

- Community, lost-and-found, and notice boards load authenticated records from Supabase. Students can create community posts and lost-and-found posts; authorized staff can publish notices.
- Students can update their profile details and view their own community, lost-and-found, safety, support, housing, and marketplace activity.
- Student support requests are private to the student and authorized support staff. Accommodation listings require staff verification before they appear publicly.
- UniMarket supports authenticated browsing and listing. Buyer-seller messaging is not implemented yet.
- The admin workspace shows live counts, supports notice publishing, and lets authorized admins update complaint, community-post, and student-support statuses. Status changes are written to the admin audit log. Admin access requires a trusted `app_metadata.role=admin` claim and the `009_admin_workflows.sql` migration.
- Chat tables and policies exist, but the app does not yet include a chat interface or message APIs.
- The private evidence bucket enforces MIME allowlisting and a 10 MB maximum. Malware scanning and attachment metadata/retention workflows still need to be implemented.
- Add distributed rate limiting and abuse monitoring to complaint, report, and upload endpoints.
- Verify the conflicting student email domains with COER; configure server-side enforcement and Supabase Auth protections before registration is opened.
- Run `npm run lint`, `npm run typecheck`, and `npm run build`; then test RLS, OTP flows, and mobile layouts with real Supabase test accounts.

## Database reset

This repository contains Supabase SQL migrations but does not include a local Supabase CLI project configuration or local database. No database reset has been run. Do not run a reset against the hosted project configured in your environment; configure a separate local Supabase stack first if you need a clean development database.
