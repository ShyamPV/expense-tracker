---
name: Budget Tracker
description: A private, in-browser money tracker in Apple-style glass. The month you can see at a glance.
colors:
  accent: "#007AFF"
  accent-fill: "#0068D6"
  neg-solid: "#D70015"
  accent-text: "#0066CC"
  pos: "#248A3D"
  pos-fill: "#34C759"
  neg: "#D70015"
  neg-fill: "#FF3B30"
  warn: "#B25000"
  warn-fill: "#FF9500"
  indigo: "#5856D6"
  pink: "#FF2D55"
  ground: "#F2F2F7"
  surface: "#FFFFFF"
  surface-2: "#F7F7FA"
  fill: "rgba(118, 118, 128, .12)"
  fill-2: "rgba(118, 118, 128, .2)"
  separator: "rgba(60, 60, 67, .12)"
  separator-strong: "rgba(60, 60, 67, .22)"
  label: "#1D1D1F"
  label-2: "#6E6E73"
  label-3: "#737378"
  placeholder: "#636366"
  chart-grid: "rgba(60, 60, 67, .1)"
  glass: "rgba(255, 255, 255, .64)"
  glass-strong: "rgba(255, 255, 255, .8)"
  glass-edge: "rgba(255, 255, 255, .75)"
  modal-overlay: "rgba(0, 0, 0, .24)"
  tint-import: "#32ADE6"
  tint-overview: "#007AFF"
  tint-transactions: "#30B0C7"
  tint-budgets: "#34C759"
  tint-insights: "#5856D6"
  tint-recurring: "#FF9500"
  tint-categories: "#FF2D55"
  tint-settings: "#8E8E93"
typography:
  display:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"SF Pro Display\", \"Segoe UI Variable Display\", \"Segoe UI\", system-ui, sans-serif"
    fontSize: "34px"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.028em"
  headline:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"SF Pro Display\", \"Segoe UI Variable Display\", \"Segoe UI\", system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  title:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"SF Pro Display\", \"Segoe UI Variable Display\", \"Segoe UI\", system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 650
    lineHeight: 1.25
    letterSpacing: "-0.016em"
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"Segoe UI Variable Text\", \"Segoe UI\", system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "-0.005em"
  control:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"Segoe UI Variable Text\", \"Segoe UI\", system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "-0.01em"
  label:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"SF Pro Text\", \"Segoe UI Variable Text\", \"Segoe UI\", system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: "normal"
  figure:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"SF Pro Display\", \"Segoe UI Variable Display\", \"Segoe UI\", system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.02em"
    fontFeature: "\"tnum\" 1"
  figure-lead:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"SF Pro Display\", \"Segoe UI Variable Display\", \"Segoe UI\", system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.02em"
    fontFeature: "\"tnum\" 1"
rounded:
  capsule: "999px"
  sheet: "30px"
  card: "26px"
  appbar: "24px"
  card-phone: "22px"
  group: "20px"
  panel: "18px"
  tile: "16px"
  day: "14px"
  field: "12px"
  mark: "10px"
spacing:
  hair: "2px"
  chip-gap: "6px"
  control-gap: "8px"
  row: "10px"
  stack: "12px"
  card-gap: "16px"
  card-pad: "20px 22px 22px"
  card-pad-phone: "16px 16px 18px"
  appbar-gap: "26px"
  gutter: "clamp(14px, 2.4vw, 40px)"
components:
  button-primary:
    backgroundColor: "{colors.accent-fill}"
    textColor: "#FFFFFF"
    typography: "{typography.control}"
    rounded: "{rounded.capsule}"
    padding: "0 18px"
    height: "38px"
  button-primary-hover:
    backgroundColor: "color-mix(in srgb, #0068D6 88%, #000)"
  button-secondary:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.label}"
    typography: "{typography.control}"
    rounded: "{rounded.capsule}"
    padding: "0 18px"
    height: "38px"
  button-secondary-hover:
    backgroundColor: "{colors.fill-2}"
  button-danger:
    backgroundColor: "color-mix(in srgb, #FF3B30 12%, transparent)"
    textColor: "{colors.neg}"
    rounded: "{rounded.capsule}"
    height: "38px"
  button-sm:
    padding: "0 14px"
    height: "32px"
  icon-button:
    backgroundColor: "transparent"
    textColor: "{colors.label}"
    rounded: "{rounded.capsule}"
    size: "38px"
  icon-button-hover:
    backgroundColor: "{colors.fill}"
  link-button:
    textColor: "{colors.accent-text}"
    typography: "{typography.control}"
  chip:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.label}"
    rounded: "{rounded.capsule}"
    padding: "0 13px"
    height: "32px"
  chip-on:
    backgroundColor: "color-mix(in srgb, var(--c) 15%, #FFFFFF)"
    textColor: "{colors.label}"
  segmented-track:
    backgroundColor: "{colors.fill}"
    rounded: "{rounded.capsule}"
    padding: "3px"
  segmented-active:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.label}"
    rounded: "{rounded.capsule}"
    padding: "0 15px"
    height: "32px"
  input:
    backgroundColor: "{colors.fill}"
    textColor: "{colors.label}"
    rounded: "{rounded.field}"
    padding: "0 13px"
    height: "38px"
  input-focus:
    backgroundColor: "{colors.surface}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.label}"
    rounded: "{rounded.card}"
    padding: "{spacing.card-pad}"
  stat-list:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.group}"
    padding: "4px 18px"
  calendar-day:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.label}"
    rounded: "{rounded.day}"
    padding: "8px 9px 9px"
    height: "98px"
  calendar-day-selected:
    backgroundColor: "{colors.surface}"
  bill-capsule:
    textColor: "{colors.label}"
    rounded: "{rounded.capsule}"
    padding: "2px 7px"
  meter:
    backgroundColor: "{colors.fill}"
    rounded: "3px"
    height: "6px"
  appbar:
    backgroundColor: "{colors.glass}"
    rounded: "{rounded.appbar}"
    padding: "7px 8px 7px 12px"
  nav-tab:
    textColor: "{colors.label-2}"
    typography: "{typography.control}"
    rounded: "{rounded.capsule}"
    padding: "0 14px"
    height: "38px"
  nav-tab-active:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.label}"
  sheet:
    backgroundColor: "{colors.glass-strong}"
    textColor: "{colors.label}"
    rounded: "{rounded.sheet}"
    padding: "24px"
    width: "460px"
  toast:
    backgroundColor: "{colors.glass-strong}"
    textColor: "{colors.label}"
    rounded: "{rounded.group}"
    padding: "10px 8px 10px 16px"
---

# Design System: Budget Tracker

## Overview

**Creative North Star: "The Wall Planner Under Glass"**

The app is a household month planner seen through Apple's glass. A month calendar of daily spending, with bills sitting on their dates, is the working surface; a thin sheet of frosted glass floats above it carrying the navigation. Content is solid, quiet and rounded: white cards on a pale grouped-grey ground (black and near-black in dark mode). The only translucent things are the things you steer with: the app bar, the phone tab bar, sheets and toasts. Everything else is paper.

Each page owns one Apple system colour, its tint. The tint does not paint the content; it lights the ambient field behind the glass (three soft radial washes at 26%, 14% and 9%), colours the active tab's icon and the brand mark, and cross-fades over 0.7s when you change page. Density is that of a native utility: 15px body text, 38px capsule controls, label/value rows separated by hairlines, numbers in tabular figures. Figures are never shouted from tiles; they sit at the right edge of a labelled row and open the transactions behind them.

This system replaces the category default of KPI tiles over a flat sidebar. It is not a dashboard of hero numbers, not a dark neon finance app, and not glass everywhere: frosted content cards are what this system exists to avoid.

**Key Characteristics:**
- Glass on the navigation layer only; solid rounded cards for content.
- Apple system colours with paired light/dark values; shapes use the bright `-fill` variant, text uses the darker AA variant.
- One tint per page, carried by ambient light, not by content.
- System font stack, weight-ranked type, tabular figures on every amount.
- Capsules for every control; continuous large radii (26px) for cards.
- One travelling spring: the glass capsule that slides under the active tab.

## Colors

Apple system colours on a tinted grey ramp, each with a light and a dark value; colour carries meaning (money in, over budget, category) and never decoration.

Dark mode (`html.dark`, follows the system with a manual toggle) swaps every token; the dark values are part of the system:

| Token | Light | Dark |
|---|---|---|
| ground | #F2F2F7 | #000000 |
| surface | #FFFFFF | #1C1C1E |
| surface-2 | #F7F7FA | #242427 |
| fill / fill-2 | 118,118,128 at .12 / .2 | 118,118,128 at .24 / .34 |
| separator / -strong | 60,60,67 at .12 / .22 | 84,84,88 at .42 / .7 |
| label / -2 / -3 | #1D1D1F / #6E6E73 / #737378 | #F5F5F7 / #AEAEB2 / #98989D |
| placeholder | #636366 | #8E8E93 |
| accent / accent-text | #007AFF / #0066CC | #0A84FF / #4DA3FF |
| pos / pos-fill | #248A3D / #34C759 | #30D158 / #30D158 |
| neg / neg-fill | #D70015 / #FF3B30 | #FF6961 / #FF453A |
| warn / warn-fill | #B25000 / #FF9500 | #FFB340 / #FF9F0A |
| indigo / pink | #5856D6 / #FF2D55 | #5E5CE6 / #FF375F |
| glass / glass-strong | white at .64 / .8 | 36,36,40 at .56 / 44,44,48 at .78 |
| glass-edge | white at .75 | white at .13 |
| modal-overlay | black at .24 | black at .5 |

`accent-fill` keeps its light value in dark mode.

### Primary
- **System Blue** (accent): the interactive colour. Focus rings (at 70%), selection (28%), the selected calendar day's 2px ring, input focus halo, caret, the "new" dot. Shapes only; never body text on white.
- **Deep Button Blue** (accent-fill): the fill behind white text on primary buttons and the active period badge. It exists because white on System Blue fails AA; white on this blue passes (5.0:1).
- **Solid Alert Red** (neg-solid, #D70015 in both themes): the fill behind white text on the calendar's today marker and destructive buttons. White on System Red fails AA; white on this red passes (5.4:1).
- **Link Blue** (accent-text): links, link buttons, the toast action, the hover state of tappable row labels.

### Secondary
- **Ledger Green** (pos / pos-fill): money in. `pos` colours income figures and positive net; `pos-fill` fills budget meters under 80%, income chart series and success dots.
- **Alarm Red** (neg / neg-fill): over budget, negative net, errors, destructive actions, the today marker. `neg` for text, `neg-fill` for meters, chart series and dots.
- **Caution Orange** (warn / warn-fill): budgets at 80% or more, rows still needing a category (`unset-bg` is warn-fill mixed 9% into the surface; 6% in dark).

### Tertiary
- **Page tints** (tint-import … tint-settings): the colour each page owns, set as `--tint` on `body[data-page]` and registered with `@property` so it can animate. Used for the ambient wash, the brand mark gradient, the active tab icon, calendar-day hover (8% mix) and the recurring badge (14% mix).
- **Category and account colours**: twelve Apple system colours for categories (#FF3B30, #34C759, #007AFF, #FF9500, #5856D6, #FF2D55, #30B0C7, #AF52DE, #A2845E, #00C7BE, #FFCC00, #32ADE6) and ten for accounts. They appear as 8px dots, meter and bar fills, chart series, bill-capsule borders and the ring of a selected chip. Charts read them through the `sys()` helper so canvas colours follow the theme.

### Neutral
- **Grouped Grey** (ground): the page behind everything; also the `theme-color`.
- **Card White** (surface): every content card, active segment, focused input, nav indicator (light).
- **Inset Grey** (surface-2): surfaces inside a card: calendar days with activity, the day panel, upload slots, category tree items, inline stat groups.
- **Control Fill** (fill / fill-2): resting and hover fill of buttons, chips, inputs, segmented tracks, meter tracks.
- **Hairline** (separator): the only line in the system; divides list rows and table rows.
- **Ink** (label), **Secondary Ink** (label-2), **Tertiary Ink** (label-3): text, metadata, chevrons and disabled glyphs. All three hold AA on surface and surface-2.
- **Placeholder Ink** (placeholder): input placeholders, set with `opacity: 1` so it is not further dimmed.

### Named Rules
**The Fill-for-Shapes Rule.** Every system colour comes in two values: the bright `-fill` for dots, meters, bars and capsules, the darker plain value for text. Never set text in a `-fill` colour, and never put white text on anything but `accent-fill` or `neg-solid`.

**The Quiet Expense Rule.** Money out is set in Ink; only money in is green. Red is reserved for over budget, negative net, errors and deletion, so it still means something when it appears.

**The Tint Is Light Rule.** The page tint lights the ambient field and marks the active tab. It never fills a content card, a heading or body text.

## Typography

**Display Font:** SF Pro Display via `-apple-system`, falling back to Segoe UI Variable Display, Segoe UI, system-ui
**Body Font:** SF Pro Text via `-apple-system`, falling back to Segoe UI Variable Text, Segoe UI, system-ui

**Character:** the platform's own voice. No web fonts are loaded (the app must run offline from `file://`), so type feels native on each OS. Hierarchy comes from weight and tight negative tracking, not from size jumps.

### Hierarchy
- **Display** (700, 34px, 1.1, -0.028em): the period title on Overview ("March 2024"); page headings use the same treatment at 32px. Phone: 26px and 27px.
- **Headline** (700, 20px, -0.02em): sheet titles.
- **Title** (650, 17px, 1.25, -0.016em): card titles. The day panel heading and upload slot names use the same weight at 16px.
- **Body** (400, 15px, 1.45, -0.005em): running text, list rows (14–14.5px), page intros capped at 68ch, card notes at 72ch.
- **Control** (500, 14px, line-height 1, -0.01em): buttons, nav tabs, inputs (400, 14.5px); small controls 13.5px and 12.5px. Active tabs and segments step up to 600.
- **Label** (13px, label-2): filter labels, card meta, section titles (600), table headers (12.5px, 600). Sentence case; no uppercase, no tracking-out.
- **Figure** (700, display face, tabular): amounts. 17px in summary rows, 24px for the period's "Left over", 15.5px (650) in stat lists, 15px (650) on calendar days.

### Named Rules
**The Tabular Rule.** Every amount, date column and count is set with `font-variant-numeric: tabular-nums`. The body turns tabular figures off by default; each numeric element opts in, so prose keeps proportional figures.

**The Weight-Ranks Rule.** The scale is tight (12.5–34px). Rank with weight (400, 500, 600, 650, 700) and ink (label, label-2) before reaching for a bigger size.

**The Unbroken Figure Rule.** A figure never wraps mid-number: values are `white-space: nowrap` and shrink (`clamp(17px, 1.5vw, 21px)`) rather than break.

## Layout

A centred container up to 1720px wide, with a fluid gutter (`clamp(14px, 2.4vw, 40px)`) and 48px bottom padding. The glass app bar is sticky 12px from the top with 26px below it.

Pages are a single column of cards with a 16px rhythm. From 1100px a page becomes a two-column grid: cards marked half-width sit side by side, everything else spans. From 1500px Overview becomes a six-column grid: charts take two columns each, half cards three.

Overview leads with the month view: the calendar card (flexible) beside a 340px side column (380px from 1500px). The side column stacks, in order: new since your last visit (only when there is something), the period summary, budgets with meters, bills to come. Below 1100px the side column moves under the calendar as an auto-fit grid of 260px cards; on phones it is one column with 12px gaps.

The calendar is a seven-column grid with 6px gaps (4px on phones), Monday first. Week view uses taller days (150px); year view is a 4×3 grid of months; "All time" hides the calendar and lays the side cards out as a grid.

Breakpoints: 380px (smallest phones), 760px (phone layout: bottom tab bar, bottom sheets, list-style transaction rows), 1100px (two-column pages, side column beside calendar), 1240px (inactive tabs collapse to icons), 1500px (six-column Overview). Touch targets on the phone tab bar are 44px tall.

## Elevation & Depth

Two materials, two depth systems. Content is paper: solid, with a whisper of shadow in light mode and a hairline ring in dark. Navigation is glass: translucent fill, backdrop blur with saturation boost, a 1px light edge, an inset rim highlight on top and a soft long shadow beneath. The ambient tint behind everything is what gives the glass something to refract.

### Shadow Vocabulary
- **Card** (`0 1px 2px rgba(0,0,0,.04), 0 8px 24px -12px rgba(0,0,0,.08)`; dark: `0 0 0 1px rgba(255,255,255,.04)`): every content card and stat list.
- **Glass** (`0 10px 30px -6px rgba(20,20,40,.16), 0 2px 6px rgba(20,20,40,.06)`; dark: `0 12px 36px -8px rgba(0,0,0,.6), 0 2px 6px rgba(0,0,0,.3)`): app bar, phone tab bar, toasts.
- **Rim** (`inset 0 1px 0 rgba(255,255,255,.9), inset 0 -1px 0 rgba(0,0,0,.04)`; dark: `inset 0 1px 0 rgba(255,255,255,.13), inset 0 -1px 0 rgba(0,0,0,.3)`): always paired with the glass or sheet shadow.
- **Sheet** (`0 30px 80px -20px rgba(0,0,0,.4)` + rim): modals.
- **Indicator** (`0 1px 2px rgba(0,0,0,.06), 0 6px 16px -6px rgba(0,0,0,.18), inset 0 1px 0 rgba(255,255,255,.9)`): the capsule under the active tab.
- **Lifted segment** (`0 1px 2px rgba(0,0,0,.08), 0 3px 8px -3px rgba(0,0,0,.12)`): the active segment in a segmented control (light only; dark uses #636366 with no shadow).
- **Button glow** (`0 4px 14px -6px` accent at 80%): primary buttons only.

### Glass recipes
- **Bar glass** (app bar, phone tab bar): `glass` fill, `blur(22px) saturate(185%)`, 1px `glass-edge`, glass shadow + rim. On the app bar the glass lives on a `::before` layer, because `backdrop-filter` on the bar itself would trap the fixed phone tab bar inside it.
- **Sheet glass** (modals): `glass-strong`, `blur(40px) saturate(190%)`, over a `modal-overlay` scrim blurred 6px.
- **Toast glass**: `glass-strong`, `blur(30px) saturate(190%)`.
- **No-glass fallback**: where `backdrop-filter` is unsupported, all glass falls back to solid `surface`.

### Named Rules
**The Glass Is for Steering Rule.** Backdrop blur appears on exactly four things: the app bar, the phone tab bar, sheets and toasts. Cards, panels, calendar days, chips and tables are never translucent.

**The Paper Stays Flat Rule.** Content cards carry only the card shadow. They do not lift on hover; interactivity is shown with fill and ink changes.

## Shapes

Continuous, generous rounding and capsules. Every control (buttons, chips, tabs, segments, badges, bill capsules, the tab bar, the nav indicator) is a full capsule. Containers step down in radius as they nest: sheet 30px, card 26px (22px on phones), app bar 24px (22px on phones), stat list 20px, day panel 18px, inset tiles 16px, calendar days 14px (11px on phones), fields 12px, brand mark 10px. Meters and bars use small radii (3px) so they read as lines, not pills. Dots are 8px circles (12px in the category tree).

There are no borders on content: separation is by surface tone and hairline separators. The only strokes are the glass edge, the dashed and solid outlines of bill capsules, the selected chip's inset ring and focus rings.

## Components

### Buttons
Soft, confident capsules that press in.
- **Shape:** full capsule, 38px tall (32px small, 28px extra small).
- **Primary:** `accent-fill` with white 600 text and the button glow; darkens 12% on hover. One per view region (Import in the app bar, the main action of a card or sheet).
- **Secondary:** `fill` with Ink text, `fill-2` on hover. The default button.
- **Danger:** `neg-fill` at 12% with `neg` text (20% on hover); the solid danger variant is reserved for confirming a destructive sheet.
- **Icon button:** 38px transparent circle, `fill` on hover, scale .92 on press, 28% opacity when disabled.
- **Link button:** `accent-text`, underline on hover.
- **Press:** buttons scale to .97 on press over 0.2s on the spring curve; disabled buttons drop to 40% and do not move.

### Chips
- **Style:** 32px capsule, `fill` background, a leading 8px colour dot.
- **State:** "on" mixes the chip's own colour 15% into the surface with a 1.5px inset ring at 55%. Inactive account chips dim their label and dot. The "All" category chip inverts (Ink background, surface text) when on. Chip strips that overflow scroll horizontally with a fade mask on the trailing 40px.

### Segmented controls
A `fill` capsule track with 3px padding holding 32px capsule segments; the active segment is a lifted `surface` capsule in 600 weight. Used for period length (Month / Week / Year / All time) and transaction tabs.

### Cards / Containers
- **Corner Style:** 26px (22px on phones).
- **Background:** `surface`; nested regions use `surface-2`.
- **Shadow Strategy:** Card shadow only (see Elevation).
- **Border:** none.
- **Internal Padding:** 20px 22px 22px (16px 16px 18px on phones); 16px between cards (12px on phones).
- **Title row:** card title left, a link button or meta right. No eyebrows or kickers above titles.

### Stat lists (label/value)
Sets of figures are a grouped list, not tiles: a `surface` group (20px radius, 4px 18px padding) of rows with the label left in `label-2` and the tabular figure right, each row closed by an inset hairline, flowing into two columns when there is room (min 250px). Inside a card the group sits on `surface-2` with no shadow.

### Summary rows (Overview)
The period summary is a list of buttons: Money in, Spent, Left over, Transactions. Each row has its label left, figure right (17px; Left over 24px), and a 14px `label-3` chevron that says it can be opened. Hovering turns the label `accent-text`; activating opens the transactions behind the figure. The same tappable row pattern (dot, name, value, chevron) serves new-since-last-visit and bills to come.

### Inputs / Fields
- **Style:** 38px tall, `fill` background, no border, 12px radius, 14.5px text, `placeholder` ink. Selects use the same field with a custom up/down chevron.
- **Focus:** the field turns `surface` and gains a 3.5px accent halo at 32% plus a 1px inset accent edge at 60%.
- **Error:** a `neg` message line under the field in sheets.

### Navigation
- **Desktop:** the glass app bar holds the brand (a tinted gradient mark and the name), the centred tabs and, on the right, the theme toggle and the primary Import button. Tabs are 38px capsules with an 18px icon and label in `label-2`; the active tab is Ink at 600 with its icon in the page tint, and sits on the nav indicator.
- **Nav indicator:** a single capsule that glides to the active tab (transform and width over 0.55s on the spring curve). In light mode it is `surface` with the indicator shadow; in dark it is white at 14% with a rim. It is the system's one travelling spring.
- **Medium widths (≤1240px):** inactive tabs collapse to icons; the active tab keeps its label.
- **Phone (≤760px):** the tabs leave the app bar and become a floating bar-glass capsule pinned 12px above the bottom safe area, with 44px tabs and 21px icons. Settings moves into the app bar as an icon button and Import becomes an icon-only circle.

### Sheets and toasts
- **Sheets:** sheet glass, 30px radius, 24px padding, 460px wide (640px wide variant). On phones they rise from the bottom edge with only the top corners rounded and respect the safe area. Entrances use `sheet-in` (rise 16px, scale from .96, 0.4s).
- **Toasts:** toast glass capsules (20px radius) bottom right (above the tab bar on phones), led by an 8px status dot (accent, `pos-fill` or `neg-fill`), with an optional `fill` action capsule and an icon close button. At most four on screen.

### Month calendar (signature)
- **Day:** a 98px `surface-2` tile (14px radius) with the date numeral (13px 600 `label-2`), the day's spend as a figure, money in as `+$` in `pos`, up to two bill capsules, and at its foot a 5px spend bar split into category colours, its width scaled to the period's biggest day. Days with no activity have no tile; out-of-month days fade to 40%.
- **Today:** the numeral sits in a red capsule, as in Apple Calendar.
- **Selected:** the tile turns `surface` with a 2px accent ring and a soft accent shadow, and the day panel opens beneath the grid listing that day's transactions and expected bills.
- **Bill capsules:** solid outline with a 16% category-colour fill = a recurring bill paid that day; dashed outline with 10% fill and a `~` amount = a bill expected after the latest import. A legend in the card meta says so.
- **Phone:** tiles shrink to 58px, centre their contents, drop the money-in line and bill names, and keep the amounts.

### Meters
6px `fill` track with a 3px radius; the fill is `pos-fill` under 80%, `warn-fill` from 80%, `neg-fill` over 100%, where the value text also turns `neg`. Budgets page bars are 8px.

### Icons
One inline SVG set drawn through the `icon()` helper: 24px viewBox, 1.9 stroke, round caps and joins, `currentColor`, 16px by default (18px in tabs, 21px in the phone tab bar, 14px for chevrons and close). No emoji, no icon font, no glyph characters standing in for icons.

## Do's and Don'ts

### Do:
- **Do** keep glass (`backdrop-filter` blur + saturate, translucent fill, 1px glass edge, rim highlight) on the app bar, phone tab bar, sheets and toasts only.
- **Do** put content on solid `surface` cards with 26px radius and the card shadow; nest with `surface-2`.
- **Do** give each page one tint via `body[data-page]` and let it light the ambient field and the active tab icon.
- **Do** use `accent-fill` (#0068D6), or `neg-solid` (#D70015) for destructive and today marks, behind any white text; use `accent-text`, `pos`, `neg` and `warn` for coloured text and the `-fill` variants for shapes.
- **Do** set every amount in tabular figures and keep figures on one line.
- **Do** present sets of figures as label/value rows with hairline separators, and make every headline figure open the transactions behind it (with a chevron at rest).
- **Do** mark bills on the calendar as capsules: solid when paid, dashed when expected.
- **Do** keep the 2.5px accent focus ring (`color-mix` accent 70%, 2px offset) on every interactive element, and the halo-plus-edge focus on fields.
- **Do** draw icons only from the `icon()` SVG set.
- **Do** honour `prefers-reduced-motion`: animations and transitions collapse to 0.01ms and programmatic scrolling becomes instant.
- **Do** define a dark value for every new colour token under `html.dark`.

### Don't:
- **Don't** make content cards, calendar days, chips or tables translucent or blurred.
- **Don't** use coloured side stripes (`border-left` accents) on cards, alerts, toasts or rows; status is a leading dot or a tinted background.
- **Don't** build big-number KPI tiles; figures live in labelled rows.
- **Don't** use emoji or text glyphs as icons.
- **Don't** set text in a `-fill` colour or in a category colour; categories are shown with dots, bars and rings.
- **Don't** colour expenses red in text; red means over budget, negative, error or delete.
- **Don't** add a second travelling spring animation; the sliding nav indicator is the one. The spring curve is otherwise used only for brief press-scale feedback (scale .92–.98, ≤0.25s).
- **Don't** add borders around content cards or uppercase, letter-spaced labels and eyebrows above titles.
- **Don't** load web fonts or any external resource; the type is the platform's.
