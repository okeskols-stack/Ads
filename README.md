# Ads Giveaway Platform

Standalone giveaway and referral-tracking application. This repository, Vercel project and Supabase project are independent of Healtek and OD'S Store.

## Stack
- Next.js 15 / React 19
- Supabase Auth and Postgres
- Vercel deployment from the `main` branch

## Environment
Copy `.env.example` to `.env.local` for local development and set:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

The Vercel project has these variables configured for production, preview and development.

## Current functionality
- Public campaign landing page and campaign information
- Email/password signup and sign-in; name and phone stored in participant profile
- Unique referral code for each participant
- Unique browser visit tracking per referral code (a visit is not a verified qualifying referral)
- Participant dashboard with visit totals and reward status
- Admin participant review, reward status updates and campaign activation/closure
- Reserved advertising placement (not an incentivized task)

## Admin setup
Create your own participant account first. To grant that account admin access, run this SQL in the Supabase SQL editor, replacing the email address:

```sql
update public.profiles
set role = 'admin'
where user_id = (
  select id from auth.users where email = 'YOUR_ADMIN_EMAIL'
);
```

The admin panel then appears in that account's dashboard. Do not grant admin access to ordinary participants.

## Important operational notes
- Supabase email confirmation settings determine whether a new participant must confirm their email before signing in.
- The current build does not send reward approval SMS/email. It records the decision in the dashboard; delivery requires a separately configured email/SMS provider.
- Rewards are manually reviewed. Referral visits alone do not guarantee a reward.
- Do not ask users to view or click ads as a condition of participation, and do not reward ad engagement.
- Set the public site's production URL in Supabase Auth URL Configuration before enabling email confirmation links in production.
