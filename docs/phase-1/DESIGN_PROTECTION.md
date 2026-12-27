# Hypercells — Design System Protection Inventory

**Phase:** 1.0 (Repository Preparation, Baseline Verification and Design Protection)
**Baseline Commit:** `28c67c8d97e5fc1df4268bae19e06364f3a6c8b3` (`main`)
**Development Branch:** `feat/phase-1-prototype`
**Status:** Authoritative baseline captured — **no CSS or UI files were modified**.

---

## 1. Purpose

The existing Hypercells frontend (landing page, authentication views, and 13 application screens) is the **approved visual baseline**. During Phase 1 integration (connecting simulated extraction, persistent storage, financial validation, approval workflows, and real CSV exports), all styling, typography, spacing, colour palettes, and component layouts must remain unchanged unless explicitly authorized by the technical lead.

---

## 2. Verified Design Tokens (`src/styles/tokens.css`)

### 2.1 Typography

- **Font Family (`--hc-font`):** `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif` (Google Fonts `Inter` weights `400;500;600` loaded in `index.html`).
- **Semantic Workspace Font Sizes:**

| Token | Actual Value (`tokens.css`) | Preliminary Spec | Match | Notes / Component Overrides |
| --- | --- | --- | --- | --- |
| `--hc-ws-fs-page` | `23px` | `23px` | YES | Used by `.hc-dash-title` (`font-weight: 500`, `letter-spacing: -0.45px`, `line-height: 1.25`). Mobile `≤767px`: `22px` / `600`. |
| `--hc-ws-fs-doc` | `20px` | `20px` | TOKEN MATCH / OVERRIDE | `.hc-rev-doc-id` in `workspace.css:1462` hardcodes `24px` (`font-weight: 600`) on desktop; overridden to `20px` at `≤960px` in `responsive.css`. |
| `--hc-ws-fs-section` | `15px` | `15px` | YES | Used by `.hc-ws-card__title` (`font-weight: 500`). |
| `--hc-ws-fs-sub` | `13px` | — | — | Defined in `tokens.css`. |
| `--hc-ws-fs-body` | `13px` | `13px` | YES | Defined in `tokens.css`. |
| `--hc-ws-fs-control` | `12.5px` | `12.5px` | YES | Used by `.hc-ws-primary-btn` (`font-weight: 500`). |
| `--hc-ws-fs-label` | `12px` | `12px` | YES | Used by `.hc-dash-desc` (`font-weight: 400`). |
| `--hc-ws-fs-meta` | `11.5px` | `11.5px` | YES | Defined in `tokens.css`. |
| `--hc-ws-fs-chart` | `11px` | `11px` | TOKEN MATCH / OVERRIDE | `.hc-chart-axis-text` in `dashboard-charts.css:179` hardcodes `10.5px`. |
| `--hc-ws-fs-kpi` | `28px` | `28px` | TOKEN MATCH / OVERRIDE | `.hc-dash-kpi__value` in `dashboard-charts.css:86` hardcodes `30px` (`font-weight: 500`). `.hc-dash-metric__value` in `workspace.css:535` hardcodes `32px`. Mobile `≤767px`: `24px`. |
| `--hc-ws-fs-total` | `22px` | `22px` | YES | Matches `.hc-appr-grand` (`font-size: 22px; font-weight: 500`). |

### 2.2 Font Weights

- Regular: `400` (body text, labels, metadata, subtitles, inactive nav items)
- Medium: `500` (page headings, card titles, primary buttons, KPI values, financial totals, active breadcrumb)
- Semibold: `600` (Review Studio desktop doc ID `.hc-rev-doc-id`, mobile `.hc-dash-title` `≤767px`, collapsed nav count badge)

### 2.3 Colour Tokens (`src/styles/tokens.css`)

| Category | Token | Value | Notes |
| --- | --- | --- | --- |
| Brand & Surfaces | `--hc-bg` | `#f7f7f2` | Workspace shell uses `#f7f8f6` locally |
| Brand & Surfaces | `--hc-surface` | `#fcfcfc` | Workspace cards use `#ffffff` locally |
| Brand & Surfaces | `--hc-surface-pure` | `#ffffff` | Pure white card/topbar surface |
| Brand & Surfaces | `--hc-surface-muted` | `#f4f6f4` | Muted surface |
| Text | `--hc-heading` | `#20332e` | Workspace uses `#252a27` locally |
| Text | `--hc-heading-accent` | `#286548` | Accent heading |
| Text | `--hc-text-body` | `#46524f` | Body text |
| Text | `--hc-text-secondary` | `#69736f` | Secondary text |
| Text | `--hc-text-muted` | `#7b8581` | Muted text |
| Actions | `--hc-primary` | `#245d3d` | `.hc-ws-primary-btn` uses `#234b39` locally |
| Actions | `--hc-primary-hover` | `#1d5034` | `.hc-ws-primary-btn:hover` uses `#1b3d2d` locally |
| Actions | `--hc-primary-text` | `#ffffff` | Primary button text |
| Sidebar | `--hc-sidebar-bg` | `#192f28` | `.hc-ws-sidebar` & `.hc-auth__brand` use `#151918` locally |
| Sidebar | `--hc-sidebar-active` | `#397654` | `.hc-ws-nav-item--active` uses `#294638` with `#a8cdb9` left bar |
| Sidebar | `--hc-sidebar-text` | `#d7e2dd` | Active nav uses `#e3ede6` |
| Sidebar | `--hc-sidebar-muted` | `#90a49b` | Nav section label uses `#929d96` |
| Sidebar | `--hc-sidebar-divider` | `rgba(255, 255, 255, 0.08)` | Workspace divider uses `#303833` |
| Borders | `--hc-border` | `#e1e5e1` | Workspace uses `#dde1dd` / `#e7eae6` |
| Borders | `--hc-border-strong` | `#d0d7d2` | Strong border |
| Status (Success) | `--hc-success-bg` | `#e6f0e3` | Success dot `#477b60` |
| Status (Success) | `--hc-success-text` | `#286548` | Success text |
| Status (Warning) | `--hc-warning-bg` | `#fff4dc` | Warning dot `#c9962b` / `#a68143` |
| Status (Warning) | `--hc-warning-border` | `#efd7a1` | Warning border |
| Status (Warning) | `--hc-warning-text` | `#6e5218` | Warning text |

Additional semantic status dot colours defined directly in `src/styles/workspace.css`:
- `.hc-ws-dot--green`: `#477b60`
- `.hc-ws-dot--amber`: `#a68143`
- `.hc-ws-dot--red`: `#ad5555`
- `.hc-ws-dot--blue`: `#557b9c`
- `.hc-ws-dot--neutral`: `#77827a`

### 2.4 Spacing Scale (`src/styles/tokens.css`)

| Token | Value | Preliminary Spec Match |
| --- | --- | --- |
| `--hc-sp-1` | `4px` | YES |
| `--hc-sp-2` | `8px` | YES |
| `--hc-sp-3` | `12px` | YES |
| `--hc-sp-4` | `16px` | YES |
| `--hc-sp-5` | `20px` | YES |
| `--hc-sp-6` | `24px` | YES |
| `--hc-sp-8` | `32px` | YES |

### 2.5 Layout Dimensions & Border Radii

- Landing navbar height (`--hc-nav-height`): `60px`
- Landing navbar max width (`--hc-nav-max-width`): `1280px`
- Workspace topbar height (`--hc-ws-topbar-h`): `48px` (matches preliminary spec) — `52px` on Review Studio mobile (`≤960px`), `56px` on workspace mobile (`≤767px`).
- Sidebar expanded width (`.hc-ws-sidebar`): `240px`
- Sidebar collapsed width (`.hc-ws--collapsed .hc-ws-sidebar`): `68px`
- Sidebar collapse transition: `260ms cubic-bezier(0.22, 1, 0.36, 1)`
- Content panel switch animation: `hc-ws-panel-in 220ms cubic-bezier(0.22, 1, 0.36, 1)`
- Preview radius (`--hc-preview-radius`): `14px`
- Workspace cards: `border-radius: 7px` (`workspace.css`), KPI/Chart cards: `border-radius: 8px` (`dashboard-charts.css`)
- Buttons/inputs/selector: `border-radius: 5px`–`6px`
- Nav items: `border-radius: 4px`, height `38px`

### 2.6 Responsive Breakpoints

- `1440px`, `1320px`, `1180px` (`dashboard-charts.css` — KPI grid & chart row collapse)
- `1024px` (`workspace.css`, `responsive.css` — Approval list→detail flow, content padding)
- `960px` (`responsive.css` — Review Studio mobile pane switch & sticky footer)
- `900px` (`workspace.css`, `responsive.css` — Mobile sidebar drawer, Settings/Account horizontal chip nav)
- `767px` (`responsive.css`, `dashboard-charts.css` — Mobile cards replace tables, 44px touch targets, bottom filter sheets, 16px input font size)
- `640px` (`workspace.css` — header/attention stacking)
- `374px` (`responsive.css`, `dashboard-charts.css` — single-column KPI grid)

---

## 3. Protected Files Inventory

These files MUST NOT be unnecessarily modified during Phase 1 backend integration:

### Stylesheets (STRICTLY PROTECTED)
- `src/styles/tokens.css`
- `src/styles/landing.css`
- `src/styles/mobile-landing.css`
- `src/styles/auth.css`
- `src/styles/workspace.css`
- `src/styles/dashboard-charts.css`
- `src/styles/interactive.css`
- `src/styles/responsive.css`

### Landing Page Components (STRICTLY PROTECTED)
- `src/components/Navbar.tsx`
- `src/components/HeroSection.tsx`
- `src/components/MobileHeroPreview.tsx`
- `src/components/SupportedCapabilities.tsx`
- `src/components/DocumentWorkflow.tsx`
- `src/components/WorkspaceShowcase.tsx`
- `src/components/MobileShowcasePreview.tsx`
- `src/components/DocumentReviewStudio.tsx`
- `src/components/AutomationControl.tsx`
- `src/components/IntegrationsSection.tsx`
- `src/components/AccountabilitySection.tsx`
- `src/components/FinalCTA.tsx`
- `src/components/LandingFooter.tsx`
- `src/components/HypercellsLogo.tsx`

### Static Assets (STRICTLY PROTECTED)
- `public/*.jpg`
- `public/wireframes/*.jpg`

### Shared Shell & UI Primitives (REUSE ONLY — DO NOT REPLACE)
- `src/components/shared/InteractiveUI.tsx` (`DetailDrawer`, `ConfirmDialog`, `SegmentedBar`, `PipelineStepper`, `ActivityTimeline`, `MiniBarChart`, `MiniLineChart`, `FilterChip`, `Toast`)
- `src/components/workspace/WorkspaceLayout.tsx` (props may be wired to live data in Phase 1.2/1.6/1.9 without changing layout/CSS)
- `src/components/workspace/FilterSheet.tsx`
- `src/components/workspace/DashboardCharts.tsx`
- `src/components/auth/AuthLayout.tsx`

---

## 4. Rules for Phase 1 Integration

1. **Reuse existing class names** (`hc-ws-*`, `hc-dash-*`, `hc-rev-*`, `hc-appr-*`, `hc-docs-*`, `hc-set-*`, `hc-integ-*`, `hc-evlab-*`, `hc-mrec-*`) for all dynamic data, loading states, and empty states.
2. **Do not install Tailwind, Material UI, shadcn/ui, Chakra, or any new CSS/UI framework.**
3. **Preserve responsive dual rendering**: Desktop tables (`hc-desktop-table`) paired with mobile record cards (`hc-mobile-records`) must both bind to the same live API arrays.
4. **Do not alter typography, colours, spacing, radii, or animations** while replacing hardcoded constants with API calls.
5. **Do not change landing page routes or components.**
6. **Respect `tokens.css` vs local overrides**: Do not perform unrequested CSS "cleanup" to reconcile `#151918` vs `--hc-sidebar-bg` or `30px` vs `--hc-ws-fs-kpi`; the rendered appearance in the current repository is the approved baseline.
