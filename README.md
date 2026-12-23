<<<<<<< HEAD
# Save the Paws — Next.js Web + Expo Mobile + Shared Supabase

This monorepo keeps the Next.js web application, existing React Native + Expo mobile application, and shared Supabase backend in separate directories. Both clients connect to the same Supabase project (`https://yievwdyxkklybtheicsc.supabase.co`), and neither client contains secret/service-role credentials.

## Project Structure

```text
save-the-paws/
├── web-app/          # Next.js (App Router, TypeScript) web portal
├── mobile-app/       # Existing React Native + Expo mobile app (preserved)
├── backend/
│   └── supabase/     # Shared SQL migrations, config.toml, and Edge Functions
├── .gitignore
├── package.json
└── README.md
```

## 1. Web App (Next.js App Router)

```bash
cd web-app
npm install
cp .env.example .env.local
# Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local
npm run dev
```

Production build & checks:
```bash
npm run typecheck
npm run lint
npm run build
```

## 2. Mobile App (React Native + Expo)

```bash
cd mobile-app
npm install
cp .env.example .env
# Configure EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY in .env
npx expo-doctor
npx expo start
```

TypeScript & unit tests:
```bash
npm run typecheck
npm run lint
npm run test
```

## 3. Shared Supabase Backend

All SQL migrations (`backend/supabase/migrations/`) and Edge Functions (`backend/supabase/functions/send-notification/`) live under `backend/supabase/`.

- **Authentication**: Shared Supabase Auth (`users` profile table synced via `handle_new_user()` trigger).
- **Row Level Security (RLS)**: Enabled across all 15 tables in `20261221000000_complete_schema_and_rls.sql`.
- **Auth URL Configuration**: In the Supabase Dashboard under **Authentication → URL Configuration**, add:
  - Web redirect URLs: `http://localhost:3000/**` (and your production web domain)
  - Mobile deep link: `savethepaws://auth-callback`
=======
# petRahul
>>>>>>> 306a44121d58a6deb15daee28ce65dd5db93cee4
