# IntelliHire Frontend Architecture Documentation

This document describes the folder layout, routing, visual design tokens, configurations, and naming conventions used in the redesigned IntelliHire platform.

---

## 1. Directory Structure

```text
frontend/
├── public/
│   ├── assets/              # SVG logos, multiple favicon sizes
│   │   ├── logo.svg
│   │   ├── logo-light.svg
│   │   ├── logo-dark.svg
│   │   ├── favicon-16x16.png
│   │   ├── favicon-32x32.png
│   │   ├── favicon-48x48.png
│   │   └── apple-touch-icon.png
│   ├── favicon.ico          # Multi-resolution favicon icon
│   └── site.webmanifest     # Mobile PWA web manifest
├── src/
│   ├── components/
│   │   ├── ui/              # Reusable generic UI components
│   │   │   ├── Button.jsx
│   │   │   ├── Card.jsx
│   │   │   ├── GlassPanel.jsx
│   │   │   ├── GradientHeading.jsx
│   │   │   ├── StatCard.jsx
│   │   │   ├── ScoreBadge.jsx
│   │   │   └── ErrorState.jsx
│   │   └── landing/         # Marketing Landing Page sections
│   │       ├── Hero.jsx
│   │       ├── Features.jsx
│   │       ├── Comparison.jsx
│   │       ├── FAQ.jsx
│   │       ├── Testimonials.jsx
│   │       └── Footer.jsx
│   ├── constants/           # Configurations & theme parameters
│   │   ├── themeConfig.js
│   │   ├── landingContent.js
│   │   ├── landingLinks.js
│   │   ├── landingStats.js
│   │   └── landingTestimonials.js
│   ├── layouts/
│   │   └── Layout.jsx       # Nested route wrapper holding Navbar/Sidebar
│   ├── pages/
│   │   ├── Home.jsx         # Public landing page (default /)
│   │   ├── Login.jsx        # Login & Signup screen
│   │   ├── Dashboard.jsx    # Recruiter analytics dashboard
│   │   ├── JobIntelligence.jsx
│   │   ├── Candidates.jsx
│   │   └── CandidateDetail.jsx
│   ├── services/
│   │   └── api.js           # API services wrapper & JWT interceptors
│   ├── App.jsx              # Main routing configuration
│   ├── index.css            # Stylesheet with Tailwind & CSS variables
│   └── main.jsx             # Entrypoint
├── tailwind.config.js       # Design token mapping config
└── index.html               # Main page template, holds SEO metas & schema
```

---

## 2. Nested Routing

The application uses **React Router DOM v6** with nested layouts:
- `/` -> Public Landing Page (`Home.jsx`).
- `/login` & `/signup` -> Public Auth forms (`Login.jsx`).
- `/dashboard` -> Protected Parent route (`Layout.jsx`). All recruiter screens render inside the layout's `<Outlet />` to prevent complete component re-renders when swapping sub-views:
  - `/dashboard` (index) -> `Dashboard.jsx` (Overview)
  - `/dashboard/jobs` -> `JobIntelligence.jsx`
  - `/dashboard/candidates` -> `Candidates.jsx`
  - `/dashboard/candidates/:id` -> `CandidateDetail.jsx`

---

## 3. Token-Based Design System

All design guidelines are defined as CSS variables inside `src/index.css` under the `:root` scope and referenced by `tailwind.config.js`:
- **Colors**:
  - `--color-bg`: `#030712` (Deep Navy-Black)
  - `--color-surface`: `#080d21` (Navy Glass Card)
  - `--color-primary`: `#2563eb` (Royal Blue)
  - `--color-secondary`: `#38bdf8` (Electric Blue)
  - `--color-accent`: `#6366f1` (Indigo)
  - `--color-success`: `#10b981` (Green)
  - `--color-warning`: `#f59e0b` (Orange)
  - `--color-danger`: `#ef4444` (Red)
- **Presets**: Centralized inside `src/constants/themeConfig.js` for transition cubic-beziers, layout border-radius, matches score badges brackets, and animation durations.

---

## 4. Performance Optimizations

1. **Lazy Loading Sections**: The landing page defer-renders heavy sub-components (FAQ, Testimonials, Comparison Table, statistics) via an Intersection Observer wrapper component (`LazySection`), preventing early rendering.
2. **Recharts Deferral**: Recharts distribution charts inside `Dashboard.jsx` are not rendered on first paint. They wait until the component mounts, preventing bundles from locking the first contentful paint.
3. **Derived Calculation Memoizations**: Chart data aggregates and experience distribution buckets are memoized via React's `useMemo` hooks to avoid performance lags.

---

## 5. Accessibility (a11y) & SEO Compliance

- **Semantic Headers**: Single `h1` per view, proper `h2`/`h3` hierarchy.
- **ARIA specifications**: Decorative icons contain `aria-hidden="true"`. Icon-only buttons contain clear `aria-label` tags.
- **Color contrast**: Avoids overlaying thin blue text on dark backgrounds; adheres to WCAG AA guidelines.
- **SEO Elements**: Includes structured JSON-LD data schema, Open Graph tags, canonical URLs, and meta description headers inside `index.html`.
- **Keyboard focus**: Dialog overlays trap keyboard focus and restore the focus pointer to triggering buttons on close.
