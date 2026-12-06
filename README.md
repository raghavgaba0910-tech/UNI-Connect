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
2. Apply `001_core_schema.sql` through `013_remove_legacy_email_domain_trigger.sql` in numeric order using the Supabase SQL editor or CLI.
3. In Supabase Auth, enable the email provider and add `http://localhost:3000/auth/callback` plus the deployed `/auth/callback` URL to the allowed redirect URLs.
4. Configure the **Confirm sign up** email template to include `{{ .Token }}` for numeric registration verification. Configure the **Reset Password** template to use `{{ .ConfirmationURL }}` for account recovery.
5. Restart `npm run dev`, register a test student with their name, roll number, department, and year of study, verify the email code, create a password, then test password sign-in and password recovery alongside profile details/activity, complaint submission/tracking, photo listings, and the private evidence upload endpoint.
6. Migration 012 restricts new Auth users and email changes to `@coeruniversity.ac.in`, except for exact addresses in the private `admin_email_allowlist` table. It seeds `raghavgaba0910@gmail.com` and assigns that account the server-managed admin role. Migration 013 removes the previous `restrict_email_domain_on_signup` trigger so it cannot conflict with the new allowlist policy. Add future administrator emails to the table through the Supabase SQL editor; do not grant clients access to this table.
7. If Supabase Auth has a separate email-domain restriction enabled, remove that provider-level restriction only after migration 012 is applied; the database trigger then enforces the student-domain rule and exact admin exceptions. Custom SMTP must also be able to deliver to the allowlisted admin mailbox; a database allowlist cannot fix SMTP delivery.
8. The allowlisted admin can be provisioned without OTP using `node .\\scripts\\grant-admin-role.mjs raghavgaba0910@gmail.com --confirm`. The script requires the service-role key in the ignored local `.env.local`, creates or confirms the exact allowlisted account, assigns its admin role, and resets its password to a cryptographically generated temporary password printed once in the terminal. Save that password privately and change it immediately after signing in. Never expose or share the service-role key.
9. Test every RLS policy using separate student and admin accounts before entering real campus data.

Authenticated API and middleware requests verify JWT claims with Supabase `getClaims()` before querying the database. Projects using asymmetric JWT signing keys can verify claims locally after the signing keys are cached, avoiding an Auth-server lookup on each request; legacy symmetric signing keys still require remote verification.

### Email OTP troubleshooting

- Student registrations require `@coeruniversity.ac.in`; exact pre-approved emails in `admin_email_allowlist` may use another domain. New registrations verify with a numeric email OTP, then set a password. Subsequent sign-ins use the email and password; existing passwordless accounts can set one through the recovery flow.
- Password recovery returns through `/auth/callback` to `/set-password`. Keep the Reset Password template's `{{ .ConfirmationURL }}` and allow the local and deployed callback URLs in Supabase Auth.
- Registration collects the name, roll number, department, and year of study; the verified email is read from Supabase Auth. The name is fixed after registration, while campus details remain editable on `/profile`; the page shows the user's own activity through `get_my_profile_activity()`.
- Lost & found and CoLiving listings accept an optional JPG, PNG, or WebP photo up to 5 MB. CoLiving listings also collect the address and gender preference. Apply migrations 010 and 011 to enable photos, profile registration metadata, CoLiving details, and audited admin approvals.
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
- `/admin` Administrator dashboard with complaint, community, support, and CoLiving approval queues
- `/admin/login` Password-only administrator sign-in (no public admin registration)
- `/login` Password sign-in and email-verified registration
- `/forgot-password` Request a password recovery link
- `/set-password` Create or reset a password after verification/recovery
- `/profile` Private student profile, campus details, and recent activity
- `/community/new` Create a community help or collaboration post
- `/safety/new` Submit a concern
- `/safety/track` Check a concern status
- `/lost-found/new` Post a lost or found item
- `/support/new` Submit a private counselling or career support request
- `/accommodation/new` Submit a CoLiving listing with an optional photo for campus verification
- `/market/new` List a student marketplace item
- `/notices/new` Publish or save a campus notice (authorized staff only)

## Feature status

- Community, lost-and-found, and notice boards load authenticated records from Supabase. Listings display in responsive cards with expandable descriptions; students can post lost items and CoLiving listings with optional photos. Notices include priority, search/filter, and expandable details.
- Students can update their profile details and view their own community, lost-and-found, safety, support, housing, and marketplace activity.
- Student support requests are private to the student and authorized support staff. Accommodation listings require staff verification before they appear publicly.
- UniMarket supports authenticated browsing and listing. Buyer-seller messaging is not implemented yet.
- The admin workspace shows live counts, supports notice publishing, and lets authorized admins update complaint, community-post, and student-support statuses and approve/reject CoLiving listings. Changes are written to the admin audit log. Admin access requires a trusted `app_metadata.role=admin` claim; CoLiving approvals also require migration 011.
- Signed-in users can sign out from the top bar or mobile navigation. Admins use the same Supabase Auth password account at `/admin/login`; a trusted project owner must provision the admin role.
- Chat tables and policies exist, but the app does not yet include a chat interface or message APIs.
- The private evidence bucket enforces MIME allowlisting and a 10 MB maximum. Malware scanning and attachment metadata/retention workflows still need to be implemented.
- Add distributed rate limiting and abuse monitoring to complaint, report, and upload endpoints.
- Verify the conflicting student email domains with COER; configure server-side enforcement and Supabase Auth protections before registration is opened.
- Run `npm run lint`, `npm run typecheck`, and `npm run build`; then test RLS, OTP flows, and mobile layouts with real Supabase test accounts.

## Database reset

No database reset has been run. This workspace has only the Supabase public URL and anon key; it does not have a Supabase CLI project configuration or privileged database/Auth/Storage credentials. Those public credentials are not sufficient to safely delete all hosted application data, Auth accounts, and stored files. A complete hosted reset must be performed by the project owner using a verified backup and the Supabase dashboard or trusted server-side Admin API/database tooling. Do not use a blanket SQL `TRUNCATE ... CASCADE` against a live project: it can remove dependent system data and does not guarantee Storage file removal.
