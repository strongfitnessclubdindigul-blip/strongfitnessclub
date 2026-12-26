# Strong Fitness Club website: design, accessibility, performance & SEO report

Date: 28 Nov 2026 · Scope: every public page in `src/app` (home, 16 calculators, 853 exercise pages, 6 routines, 5 strength-standard pages, terms, privacy, 404).
Status: implemented in code and verified on a local production build (`next build` + `next start`). Nothing is deployed yet.

---

## 1. Design audit: what looked "AI-generated" and what changed

| Problem found | Where | Fix |
|---|---|---|
| Soft, very rounded cards everywhere (24px radius), pill buttons | All pages | New radius scale 4–16px. Buttons 8px, cards 12px, chips 6px. Overrides Tailwind tokens so every component tightened at once. |
| Glow blobs, blurred yellow halos, glowing button shadows | Hero, plate graphic, phone mock, pricing, buttons | Removed. One flat shadow token (`shadow-pop`) for overlays only. |
| Floating "−1.2 kg" / "Diet plan sent" cards bobbing in the hero, spinning rim text, pulsing dot | Hero | Removed with the plate artwork. Hero now uses the gym's own photo with a caption. |
| 320vh scroll-jacked barbell scene | Home | Replaced with a static "In every membership" section. No scroll hijacking; ~2.5 screens shorter on mobile. |
| Repetitive icon-in-a-box card grids (programs, coaches, calculators, standards) | Home, hubs | Ruled lists (1px lines) with left-aligned text. Easier to scan, less boxy. |
| Centered section headings with dot "eyebrows" | Every section | Left-aligned heading with a ruled label. One reading edge down the page. |
| Emoji badges (🔥 ❄️ 🧘 ★ 💪) | Exercises, routines, phone mock | Replaced with short text labels ("Warm-up", "Key lift"). |
| Fade-up animation on every block | Home | Removed. Content is visible immediately (better LCP, no motion sickness). Motion kept only where it explains something: calculator dials, body map, plate loader, menus. |
| Generic copy ("Pick your goal. We'll plan the rest.", "Simple plans. Everything included.") | Home | Rewritten in plain, specific language based on confirmed facts only. Unconfirmed claims (free trial, "no appointment needed", room layout) were left out. |

### Design system (in `src/app/globals.css`)

- **Colours:** ink `#0a0a0a`, card `#151515`, card-2 `#1c1c1c`, line `rgba(255,255,255,.12)`, paper `#f5f5f4`, muted `#b3b3b0` (≈9:1), subtle `#8c8c87` (raised from `#7d7d79` to pass 4.5:1 on cards), brand yellow `#ffc72c` (actions and key numbers only).
- **Type:** Archivo 600/700/800 for headings (only these weights download), Inter for body at 17px / 1.65. Display sizes: H1 40–66px, H2 34–45px.
- **Spacing:** 4px base. Sections 80 / 112 / 128px by breakpoint. Container max 1152px with 20/32px gutters.
- **Radius:** 4 · 6 · 8 · 10 · 12 · 16px.
- **Buttons:** `.btn` min-height 48px; `.btn-primary` (yellow), `.btn-secondary` (outline), `.btn-dark` (on yellow). Press state nudges 1px; no lift/glow.
- **Inputs:** 48px min height, 8px radius, visible yellow border on focus, red border + message on error.
- **Utilities:** `.label` (ruled eyebrow), `.link` (underlined yellow link).
- **Breakpoints:** 640 (large phone) · 768 (tablet portrait) · 1024 (tablet landscape / laptop) · 1280.
- **Motion:** `prefers-reduced-motion` now disables all CSS animation and transition site-wide.

### Page-by-page

- **Header:** solid full-width bar instead of a floating pill; active page underlined; mobile menu is a full-width ruled list with 44px+ targets.
- **Home:** Hero (photo + 3-fact strip) → Included → Programs (8, rewritten) → The gym (photo, floor list, hours) → Progress (4 steps + sample WhatsApp, labelled illustrative) → Pricing (one joined comparison strip, annual marked by a yellow rule) → Coaches → BMI → FAQ (ruled accordion) → Contact → Footer.
- **Inner pages:** shared `PageHeader` with visible breadcrumbs and one H1 on every page; calculators hub and strength standards as ruled lists; routine cards without zoom/gradient; exercise detail with numbered steps and flat badges.
- **404:** now has the site header/footer, a helpful list of likely destinations, and `noindex`.

---

## 2. Accessibility (WCAG 2.2 AA)

Done:
- Skip-to-content link; every page has one `<main id="main">`, one `<h1>`, sections labelled by their headings.
- Text contrast: all text tokens ≥ 4.5:1 on their backgrounds (subtle colour raised).
- Focus: 2px yellow outline on every focusable element.
- Target size: buttons/inputs ≥ 44–48px; nav links and chips ≥ 24px (2.5.8).
- Social icons have descriptive names ("Strong Fitness Club on Instagram"); logo link named "Strong Fitness Club, home".
- FAQ uses native `<details>` with the question as a heading.
- Form errors are inside the field label so screen readers read them with the field.
- Reduced motion respected everywhere.

Still to check by a person (Medium): a screen-reader pass with TalkBack on an Android phone, and the body-map SVG with keyboard only.

---

## 3. Performance / Core Web Vitals

| Metric | What was done |
|---|---|
| **LCP** | Hero is server-rendered with no entrance animation; hero photo has `priority` + `fetchPriority="high"` and correct `sizes`; heading font weights trimmed; all 898 pages prerendered at build. |
| **CLS** | All images use fixed aspect-ratio boxes; fonts use `display: swap` with Next's size-adjusted fallbacks; no content injected above the fold. |
| **INP** | Home sections are now server components (Programs, Pricing, FAQ, Facilities, Progress, Trainers, Included ship zero JS). Removed the scroll-driven barbell scene that updated state on every scroll frame. |
| Images | AVIF/WebP via `next/image`; 30-day optimiser cache; 30-day browser cache on `/images/*` and exercise photos. |
| Headers | `nosniff`, `Referrer-Policy`, `X-Frame-Options: SAMEORIGIN`, `Permissions-Policy`. |

Measure after deployment (owner action): run PageSpeed Insights on `/`, `/calculators/calorie` and one exercise page, mobile and desktop. Field (CrUX) data appears in Search Console after ~28 days of traffic.

---

## 4. Technical SEO

| Item | Status |
|---|---|
| Unique title + description per page | ✅ via `pageMeta()` in `src/lib/seo.ts`; titles ≤ 60 chars before the brand suffix |
| Canonical URLs | ✅ every indexable page |
| Open Graph / Twitter cards | ✅ every page; exercise pages use their own photo |
| H1 / heading hierarchy | ✅ one H1 per page, H2 per section, H3 per item |
| `robots.txt` | ✅ blocks `/admin`, `/api`; explicitly allows AI search/answer bots |
| `sitemap.xml` | ✅ 890+ URLs, with image entries for exercise and gym photos |
| Soft 404s | ✅ fixed: unknown `/exercises/…`, `/calculators/…`, `/routines/…`, `/strength-standards/…` now return HTTP 404 (`src/proxy.ts`) |
| Structured data | ✅ HealthClub (LocalBusiness) + WebSite site-wide; FAQPage on home; BreadcrumbList on inner pages; WebApplication on calculators; HowTo on exercises with steps |
| No fake data | ✅ no ratings, reviews, review counts or invented statistics in schema or copy |
| Placeholder contact data | ✅ kept **out** of schema until `contactIsPlaceholder` is set to `false` in `src/data/gym.ts` |
| `llms.txt` | ✅ `/llms.txt` generated from the same data as the pages |
| Search Console / Bing verification | ✅ ready: set `GOOGLE_SITE_VERIFICATION` / `BING_SITE_VERIFICATION` env vars |
| Analytics | ✅ Google Tag Manager (GTM-N23G3ZLJ) in `<head>` with Consent Mode v2: no analytics cookies until "Allow", never on admin/card/receipt pages |

Tracked GA4 events once enabled: `whatsapp_click`, `phone_click`, `email_click`, `directions_click`, `generate_lead` (enquiry form). Mark `generate_lead` and `whatsapp_click` as key events in GA4.

---

## 5. AEO / GEO (answer engines and AI search)

- FAQ answers are short, factual and marked up as FAQPage.
- Key facts (address, hours, prices, what's included, age limit, payment methods) appear as plain text on the home page and in `/llms.txt`, so assistants can quote them accurately.
- Calculators explain their method on-page (Mifflin–St Jeor, Asian BMI cut-offs, DOTS, etc.), which is what answer engines cite.
- AI crawlers are allowed in `robots.txt`. To block AI *training* but stay in AI *search*, switch GPTBot, ClaudeBot and Google-Extended to `disallow` (comment in `src/app/robots.ts`).

---

## 6. Owner actions (cannot be done from code)

| Priority | Action | Why |
|---|---|---|
| **Critical** | Replace placeholder phone, WhatsApp, email and social links in `src/data/gym.ts`, then set `contactIsPlaceholder: false` | Every WhatsApp/Call button currently goes to a dummy number |
| **Critical** | Deploy to Vercel and set `NEXT_PUBLIC_SITE_URL` to the real domain | Canonicals, sitemap and schema use this URL |
| **Critical** | Create/claim the **Google Business Profile** with the exact same name, address and hours as the site; add photos; pick category "Gym" | Local pack ("gym near me", "gym in Dindigul") is driven mostly by the Business Profile, not the website |
| **High** | Verify the domain in **Google Search Console** (paste the token into `GOOGLE_SITE_VERIFICATION`), submit `/sitemap.xml` | Indexing, coverage and Core Web Vitals reports |
| **High** | Create a **GA4** property and add it as a Google tag inside Tag Manager, then publish the container | Measure enquiries and WhatsApp clicks |
| **High** | Ask real members for Google reviews (in person / WhatsApp after the first month). Never buy or write reviews | Reviews are a top local ranking factor; fake ones risk suspension |
| **High** | Supply real trainer names, photos and certifications | Trust (E-E-A-T) and better coach section |
| **Medium** | Same name/address/phone on JustDial, Sulekha, Instagram, Facebook (NAP consistency) | Local citations |
| **Medium** | Verify in Bing Webmaster Tools (`BING_SITE_VERIFICATION`) | Bing also feeds ChatGPT search |
| **Low** | Shoot 6–10 more real photos (women's area, free weights, reception, outside sign) | Better hero/Facilities and Google Images |

---

## 7. Content & off-page strategy (no invented numbers)

Search volumes are not estimated here; check real data in Google Search Console after launch and in Google Keyword Planner (free with a Google Ads account).

Content to add, in order:
1. **Location page signals on home** (done): "R.M Colony", "80 Feet Road", "Dindigul" in title, H1 label, hero caption, footer.
2. **Women's fitness page** (`/womens-fitness`): coach, timings, PCOD/post-pregnancy approach. Only once the owner confirms details.
3. **Personal training page** with the real trainer profiles.
4. **Local guides** written by the coaches: e.g. "Indian vegetarian protein sources under ₹50", "How to start the gym after 40". One per month is enough.
5. **Exercise pages:** the 853 instructions come from a public dataset that other sites also use, so they will rank weakly. Rewrite the top 20 (squat, bench, deadlift, push-up, plank…) in the coaches' own words with a common-mistakes section; those are the ones worth ranking.

Off-page:
- Google Business Profile posts weekly (offers, transformations with permission).
- Instagram Reels from the gym floor linking to the site; Open Graph cards are ready for sharing on WhatsApp.
- Local partnerships: physiotherapists, schools, corporate offices in Dindigul (genuine links only).

---

## 8. Prioritised remaining issues

| Priority | Issue | Next step |
|---|---|---|
| Critical | Placeholder contact details | Owner provides real ones (section 6) |
| High | Exercise pages use shared public-domain text (duplicate across the web) | Rewrite top 20 (section 7) |
| High | No real trainer details | Owner provides |
| Medium | Screen-reader pass on body map & calculators | Manual test on a phone |
| Medium | `gen-exercises` script should also regenerate `src/data/exercises/slugs.ts` if the exercise list changes | Re-run the slug export after any data update |
| Low | Dedicated Open Graph images per calculator | Optional; the default card is used now |

---

## 9. How it was verified

- `tsc --noEmit` and `eslint`: clean.
- `next build`: 898 pages prerendered, no warnings.
- Production server checks: every page returns one H1, unique title, description, canonical, one `og:image`, expected JSON-LD types; unknown slugs return 404 with `noindex`; `robots.txt`, `sitemap.xml`, `llms.txt` served; security and cache headers present.
- Responsive check: no horizontal scroll at 360, 390, 768 and 1024px on all page types.

## 9. Update, 26 Dec 2026

**Fixed:** canonicals, sitemap, `robots.txt` and share links named `strongfitnessclub.in`, which redirects to `www`. They now name `https://www.strongfitnessclub.in` everywhere (`src/data/gym.ts`).

| Added | Where |
|---|---|
| Share card (1200 × 630) for WhatsApp, Facebook, Instagram, X, LinkedIn | `public/og-strong-fitness-club-dindigul.jpg`, used through `defaultImage` in `src/lib/seo.ts` |
| Favicon set: `favicon.ico` (16/32/48), 192 px, Apple 180 px, app icons 192/512/maskable | `src/app`, `public/icons`; rebuild with `node scripts/make-icons.mjs [banner]` |
| Web app manifest | `src/app/manifest.ts` |
| Schema: plan offers with prices, amenities, contact point, WebPage, ItemList on hub pages | `src/lib/seo.ts` |
| FAQs: membership cost, location, personal training (built from the plan data) | `src/data/gym.ts` |
| More AI and search crawlers allowed | `src/app/robots.ts` |
| IndexNow (Bing, Yandex and others): run `npm run seo:indexnow` after content changes go live | `scripts/indexnow.mjs`, key file in `public` |
| `lastmod` in the sitemap: change the `updated` date with content edits | `src/app/sitemap.ts` |

**Speed:** the hero and section fade-ins are now plain CSS instead of waiting for JavaScript, the cookie notice is part of the page HTML, and Tag Manager downloads after the page has loaded. Local scores on this computer read low on Best Practices because the Kaspersky browser add-in inserts its own script into `http://localhost` pages.

When plan prices change, also replace the share card: ₹11,999 is written in the picture and in its alt text (`src/lib/seo.ts`).

**Photos on the live site (fixed):** Vercel's free plan limits optimised images per month. The 1,700 exercise photos used it up and new requests returned HTTP 402. The site no longer uses that optimiser: exercise photos are sent as they are (about 20 KB each) and the gym's own photos have ready-made sizes in `public/images/r`. After adding or replacing a file in `public/images`, run `node scripts/make-images.mjs`.
