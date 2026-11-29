# Strong Fitness Club: Website

Public website for Strong Fitness Club, Dindigul. Built with Next.js 16, TypeScript and Tailwind CSS v4.

## Run locally

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm run lint
```

## Edit content

All content lives in **`src/data/gym.ts`**: name, address, timings, batches, plans and prices, programs, facilities, trainers, FAQ and T&C.

### ⚠️ Replace before going live

| Item | Where |
| --- | --- |
| Phone, WhatsApp, email (dummy) | `gym.phone`, `gym.phoneHref`, `gym.whatsapp`, `gym.email` |
| Social links (dummy) | `gym.social` |
| Trainer names / photos (placeholder roles) | `trainers` |
| Site URL / domain | env `NEXT_PUBLIC_SITE_URL` (Vercel → Settings → Environment Variables) |
| Logo (higher-res original) | `public/images/logo-neon.jpg`, then regenerate `src/app/icon.png`, `apple-icon.png`, `opengraph-image.jpg` |

## Images

- `public/images/`: gym's own logo and interior photos.
- No stock photos. All other artwork (icons, hero plate graphic, barbell, WhatsApp mock) is drawn in code: `src/components/Icon.tsx`, `PlateGraphic.tsx`, `sections/BarbellLoader.tsx`, `sections/Progress.tsx`.

## SEO included

Metadata + Open Graph, `sitemap.xml`, `robots.txt` (blocks `/admin`, `/api`), and `HealthClub` + `FAQPage` JSON-LD for local search.

## Contact form

Until the admin backend exists, the form validates input and opens WhatsApp with the enquiry pre-filled (no server or API key needed).
