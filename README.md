# Skill Relay

<p align="center">
  <a href=".github/assets/skill-relay-demo.mp4"><img src=".github/assets/demo.webp" width="760" alt="Skill Relay demo: a participant on a laptop asks for help, another on a phone sees it live, offers help, and both get a place to meet once it is accepted."></a>
</p>
<p align="center"><sub>Real screens from the app, two participants. <a href=".github/assets/skill-relay-demo.mp4">Watch the full 45-second demo</a>.</sub></p>

Stuck? Pass it to someone who knows. A live board for Supabase Builder Day: Seoul where participants post what they need help with or what they can help with, request a connection, and meet in person.

Built with Next.js (App Router), Tailwind CSS and Supabase (Postgres, Row Level Security, Realtime, anonymous auth).

## Setup

1. Create a Supabase project.
2. Run the files in `supabase/migrations` in order in the SQL Editor. They create the tables, RLS policies, column grants, and add `posts` and `connections` to the `supabase_realtime` publication.
3. Authentication > Sign In / Providers: enable "Allow anonymous sign-ins".
4. Authentication > Rate Limits: raise the anonymous sign-in limit (default 30 per hour per IP). Event Wi-Fi shares one IP.
5. Copy `.env.example` to `.env.local` and fill in the project URL and publishable key (Project Settings > API Keys).
6. `npm install && npm run dev`

On Vercel, set the same two `NEXT_PUBLIC_` variables. The service-role key is never used.

## Data model

- `profiles`: display name per anonymous user. Readable by participants, writable by its owner.
- `posts`: `need` or `offer`, expires 4 hours after creation. Readable while open, or by its owner, or by someone who requested a connection on it.
- `connections`: one per user per post. `post_owner_id` is copied from the post by a trigger. Only the initiator and the post owner can read it, and only the post owner can accept or decline.
