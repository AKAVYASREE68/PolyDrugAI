# PolyDrug AI – Unified Design System

Matches the approved PolyDrug AI dark navy, cyan, and violet scientific UI visual specification across both **React + Vite (`web/`)** and **Native Kotlin + Jetpack Compose (`android/`)**.

---

## 1. Color Tokens

| Token Name | Hex / Value | Usage |
|---|---|---|
| `bg.canvas` | `#050B18` | Root application background |
| `bg.sidebar` | `#081124` | Web sidebar, Android bottom bar, header chrome |
| `bg.surface` | `#0B1528` | Primary glass card surface (`~88%` opacity on web) |
| `bg.input` | `#070F20` | Text fields, nested metric tiles, table headers |
| `border.subtle` | `rgba(56, 189, 248, 0.16)` (`#1A2B4C`) | Default card and input borders |
| `border.active` | `rgba(34, 211, 238, 0.45)` | Active nav items, selected chips, focused inputs |
| `accent.cyan` | `#22D3EE` | Primary scientific highlights, icons, primary curve |
| `accent.blue` | `#3B82F6` | Mid-gradient stop, secondary bars/series |
| `accent.violet` | `#8B5CF6` | Secondary accent, chart gradients, PLGA glow |
| `gradient.cta` | `90deg: #06B6D4 -> #3B82F6 -> #8B5CF6` | Primary CTA buttons ("Sign In", "Start New Prediction") |
| `gradient.activeNav` | `90deg: rgba(6,182,212,0.22) -> rgba(139,92,246,0.18)` | Active sidebar & segmented tab pills |
| `text.primary` | `#F8FAFC` | Headings and primary values |
| `text.secondary` | `#CBD5E1` | Body copy and table cell values |
| `text.muted` | `#94A3B8` | Labels, axis ticks, helper text |
| `semantic.success` | `#10B981` | Online models, healthy status, positive metrics |
| `semantic.warning` | `#F59E0B` | Scientific applicability & OOD notices |
| `semantic.danger` | `#F43F5E` | PDF icon badge, validation errors, destructive actions |

---

## 2. Typography Scale

- **Font Family:** `Inter` / system geometric sans-serif; tabular numerals (`tabular-nums`) for all predictions, MAE/RMSE metrics, and timestamps.
- **Display Hero:** `36px–48px`, Bold (`700`), tight tracking (`-0.02em`), cyan-to-white emphasis.
- **Page Title:** `22px–26px`, Bold (`700`), `#F8FAFC`.
- **Section Heading:** `14px–16px`, SemiBold (`600`), `#F8FAFC` or uppercase tracked `#22D3EE` (`11px–12px`).
- **KPI Metric Value:** `24px–28px`, Bold (`700`), tabular numerals.
- **Body / Table:** `13px–14px` regular/medium; captions `11px–12px`.

---

## 3. Spacing, Radii & Elevation

- **Spacing Grid:** `4px` base unit (`8px`, `12px`, `16px`, `20px`, `24px`, `32px`).
- **Card Radius:** `16px` (`rounded-2xl` / `16.dp`).
- **Button & Input Radius:** `12px` (`rounded-xl` / `12.dp`).
- **Pills & Segmented Controls:** `9999px` (`rounded-full`).
- **Atmosphere:** Subtle radial cyan (`#06B6D4`) top-left and violet (`#8B5CF6`) bottom-right ambient glow behind glass cards, plus a `32px` subtle coordinate grid.

---

## 4. Reusable Component Library

| Component | Web (`web/src/components/ui/PolyDrugUI.jsx`) | Android (`android/.../ui/components/PolyDrugComponents.kt`) |
|---|---|---|
| Brand Mark | `PolyDrugLogo` (SVG hexagonal polymer-drug node graph + gradient) | `PolyDrugLogoMark` (Compose `Canvas` hexagonal network) |
| Surface Container | `GlassCard` (dark navy translucent panel + cyan/violet border) | `GlassCard` (`NavySurface` + `BorderSubtle` stroke) |
| Primary CTA | `GradientButton` (cyan-blue-violet gradient + subtle glow) | `GradientButton` (horizontal `Brush` cyan -> blue -> violet) |
| KPI Tile | `StatCard` (icon badge, tabular value, subtitle) | `StatCard` (compact icon + value + caption) |
| Input Group | `AccordionSection` (collapsible Drug / Polymer / Formulation / PK panels) | `ExpandableSectionCard` (`AnimatedVisibility` collapsible panel) |
| Segmented Tabs | `SegmentedTabs` (`Release Profile` \| `Model Performance` \| `Details`) | `SegmentedTabBar` (`Release Profile` \| `Comparison`) |
| Notice Banner | `DomainAlert` (amber/cyan scientific limitations callout) | `DomainNoticeCard` (amber border + warning icon) |
| Release Chart | Recharts custom cyan/violet/amber/emerald styling | `ReleaseCurveCanvas` (Compose `Canvas` multi-series plot) |
