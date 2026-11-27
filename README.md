# StudyX

An AI-powered study platform for college students. Find notes, books and previous year papers,
understand hard topics, and prepare for exams — in one focused dark workspace.

The frontend is connected to Supabase Auth, PostgreSQL workflows, and protected Edge Functions when
the project environment is configured. AI provider keys remain server-side; local development can
still run without those services, but authenticated data and AI generation will be unavailable.

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | React 19 + TypeScript |
| Build tool | Vite 8 |
| Styling | Tailwind CSS 4 (design tokens in `src/index.css`) |
| Animation | Motion (`motion/react`) — respects `prefers-reduced-motion` |
| Icons | `lucide-react` |
| Routing | React Router 7 (all routes code-split) |
| Linting | Oxlint |

## Getting started

You need [Node.js](https://nodejs.org) 20 or newer. In PowerShell:

```powershell
cd C:\NoteShareWebsite
npm install
npm run dev
```

Open <http://localhost:5173>.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server with hot reload on port 5173 |
| `npm run build` | Type-check and build the production site into `dist/` |
| `npm run preview` | Serve the built `dist/` on port 4173, exactly as production |
| `npm run lint` | Run Oxlint |

## Project structure

```
src/
├── types/            shared TypeScript types
├── data/             all content (replace with API responses in Stage 2)
├── services/         adapter contract + search logic (no React, no network)
├── hooks/            useToast, useReducedMotion, ToastProvider
├── components/
│   ├── ui/           Button, Card, Input, Badge, Toast, SectionHeading, PageLoader
│   ├── layout/       AppShell, Sidebar, TopBar, BottomNav, GlobalSearch,
│   │                 NotificationMenu, ProfileMenu
│   ├── navigation/   navConfig, AnimatedLink
│   ├── landing/      Hero, AiShowcase, ResourceShowcase, BentoFeatures,
│   │                 HowItWorks, FinalCta, Footer, FooterSocialLinks,
│   │                 Navbar, Reveal
│   └── dashboard/    Greeting, Continue, AiTools, ResourceList, Requests,
│                     Activity, QuickActions
├── pages/            Landing, Dashboard, Placeholder, NotFound
├── App.tsx           routes (lazy-loaded)
└── main.tsx          providers: ErrorBoundary → Router → Toasts
```

Two rules keep the code replaceable later:

- **Data lives in `src/data/`** — never hardcoded inside a component.
- **Logic lives in `src/services/`** — e.g. `searchService.ts` is pure functions, so a real search
  API can swap in without touching the UI.

## Routes

| Route | State |
| --- | --- |
| `/` | Landing page |
| `/app` | Student dashboard |
| `/app/explore`, `/app/saved`, `/app/ai`, `/app/study-space`, `/app/community`, `/app/requests`, `/app/support`, `/app/notifications`, `/app/profile`, `/app/settings` | Student application features |
| anything else | 404 page |

## Deploying

See **[DEPLOY.md](./DEPLOY.md)** for step-by-step Vercel instructions.

## AI tools

`/app/ai` provides assignment generation, exam and knowledge answers, translation, PDF text
translation, quizzes, flashcards, simple explanations, study plans, previous-paper analysis,
weak-topic detection, summaries, and practice-question generation. Results are private to the
authenticated student and can be reopened, renamed, copied, or deleted.

The AI Edge Function requires at least one of `GEMINI_API_KEY` or `GROQ_API_KEY` configured as a
Supabase Function Secret. An older secret named `gemini` is also recognized for compatibility.
The browser never receives provider keys. Apply the AI tools migration before using history rename
or delete:

```powershell
cd C:\NoteShareWebsite
supabase db push
supabase functions deploy ai-generate
```

## Notes for future backend work

- `src/services/adapter.ts` defines the `StudyXAdapter` interface. `demoAdapter` implements it with
  hardcoded data today; an `apiAdapter` will implement the same interface later, and no component
  needs to change.
- Environment variables belong in the hosting dashboard, never in this repository.
- Nothing in the codebase requires a secret today.
