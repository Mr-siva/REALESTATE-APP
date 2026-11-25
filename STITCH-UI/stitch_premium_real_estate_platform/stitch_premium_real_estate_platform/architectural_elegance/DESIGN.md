---
name: Architectural Elegance
colors:
  surface: '#f7f9ff'
  surface-dim: '#cddced'
  surface-bright: '#f7f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#edf4ff'
  surface-container: '#e2efff'
  surface-container-high: '#dbeafb'
  surface-container-highest: '#d6e4f5'
  on-surface: '#0f1d29'
  on-surface-variant: '#43474d'
  inverse-surface: '#24323f'
  inverse-on-surface: '#e8f2ff'
  outline: '#74777e'
  outline-variant: '#c3c6ce'
  surface-tint: '#48607d'
  primary: '#00152a'
  on-primary: '#ffffff'
  primary-container: '#0f2a44'
  on-primary-container: '#7992b1'
  inverse-primary: '#b0c9ea'
  secondary: '#795905'
  on-secondary: '#ffffff'
  secondary-container: '#fdd177'
  on-secondary-container: '#775804'
  tertiary: '#001906'
  on-tertiary: '#ffffff'
  tertiary-container: '#003011'
  on-tertiary-container: '#00a64b'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#d1e4ff'
  primary-fixed-dim: '#b0c9ea'
  on-primary-fixed: '#001d36'
  on-primary-fixed-variant: '#304864'
  secondary-fixed: '#ffdf9f'
  secondary-fixed-dim: '#ebc168'
  on-secondary-fixed: '#261a00'
  on-secondary-fixed-variant: '#5c4300'
  tertiary-fixed: '#66ff8e'
  tertiary-fixed-dim: '#3de273'
  on-tertiary-fixed: '#002109'
  on-tertiary-fixed-variant: '#005322'
  background: '#f7f9ff'
  on-background: '#0f1d29'
  surface-variant: '#d6e4f5'
typography:
  display-hero:
    fontFamily: Outfit
    fontSize: 56px
    fontWeight: '600'
    lineHeight: 68px
    letterSpacing: -0.02em
  display-hero-mobile:
    fontFamily: Outfit
    fontSize: 36px
    fontWeight: '600'
    lineHeight: 44px
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Outfit
    fontSize: 40px
    fontWeight: '600'
    lineHeight: 52px
    letterSpacing: -0.015em
  headline-lg-mobile:
    fontFamily: Outfit
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 36px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Outfit
    fontSize: 30px
    fontWeight: '500'
    lineHeight: 40px
  headline-sm:
    fontFamily: Outfit
    fontSize: 22px
    fontWeight: '500'
    lineHeight: 30px
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 30px
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 26px
  body-sm:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 22px
  label-caps:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.12em
  label-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
  label-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1.5rem
  gutter-desktop: 2rem
  margin: 1.25rem
  margin-tablet: 2.5rem
  margin-desktop: 4rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.5rem
  space-2xl: 4rem
  space-3xl: 6rem
---

## Brand & Style

This design system expresses a refined, architectural luxury tailored for a high-end real estate developer. The brand personality balances structural permanence, institutional trust, and understated sophistication. It deliberately eschews ostentatious, flashy visual effects in favor of balanced proportions, generous negative space, and curated materiality reminiscent of high-end editorial property monographs.

The visual style blends modern corporate minimalism with warm editorial prestige. Generous white space gives photography room to breathe, while meticulous typographic pairing pairs authoritative sans-serif display styling with ultra-legible functional sans-serif text. Surfaces suggest tactile refinement through delicate warm off-white planes, crisp fine-line architectural borders, and soft warm ambient shadows that emulate natural sunlight striking interior limestone.

## Colors

The color palette centers on a disciplined contrast between deep maritime navy and luminous warm metallics against an architectural limestone canvas:

- **Primary (`#0F2A44`)**: Deep architectural navy embodying structural permanence, executive confidence, and institutional security. Used for primary typography, solid hero actions, dark-themed master sections, and primary framing.
- **Secondary / Accent (`#C9A24D`)**: Muted, brushed warm gold. Reserved for moments of curated luxury: property badges, active navigation indicators, subtle borders on premier units, and architectural highlight rules. It should never overwhelm large fill areas.
- **Tertiary / Action Accent (`#25D366`)**: Regulated WhatsApp emerald, strictly reserved for immediate client concierge interactions and the floating quick-connect action.
- **Neutral / Slate (`#6C7A89`)**: Muted slate grey used for secondary supporting details, metadata, unit floor specs, and non-active icons.
- **Background Foundation (`#F8F6F2`)**: Off-white chalk/limestone base that softens screen glare and creates a rich editorial foundation, replacing sterile digital white.
- **Primary Body Charcoal (`#22252A`)**: High-contrast, warm-tinted dark charcoal ensuring effortless readability without the harshness of pure black.

## Typography

The typographic hierarchy relies on a pairing between the modern geometric refinement of Outfit and the neutral utility of Inter.

- **Headlines & Titles**: Outfit provides a clean, contemporary editorial cadence. Used strictly for property names, section titles, hero statements, and pull quotes. For larger sizes, tight negative letter-spacing ensures a unified silhouette.
- **Body & Information Display**: Inter handles narrative descriptions, property specifications, floor plans, and technical parameters to preserve functional clarity.
- **Labels & Micro-copy**: Subtitles, compliance identifiers, and luxury badges use all-caps tracking with `label-caps` to evoke architectural blueprint stamps and gallery identification tags.

## Layout & Spacing

The layout model uses a responsive 12-column grid designed for substantial editorial breathing room:

- **Desktop (1200px+)**: 12-column fluid grid, maximum content container of 1440px, with `4rem` outer canvas margins and `2rem` gutters. Section vertical spacing defaults to `space-3xl` (`6rem`) to create architectural presence between collections.
- **Tablet (768px - 1199px)**: 8-column layout, `2.5rem` canvas margins, and `1.5rem` gutters. Split listing views condense to stacked presentation.
- **Mobile (< 768px)**: 4-column layout, `1.25rem` outer margins, and `1rem` gutters. Multi-column metric specs reflow into balanced 2x2 grid modules.

## Elevation & Depth

Visual depth is achieved through layered structural surfaces and warm ambient shadows rather than stark drop shadows:

- **Base Canvas**: Solid `#F8F6F2` off-white limestone ground.
- **Card Surface**: Crisp `#FFFFFF` elevated off the canvas using an ambient warm shadow tinted with navy and gold undertones: `box-shadow: 0 12px 32px -4px rgba(15, 42, 68, 0.05), 0 4px 12px -2px rgba(201, 162, 77, 0.04);`.
- **Structural Outlines**: All interactive and structural surfaces pair shadow depth with a subtle, 1px border: `rgba(15, 42, 68, 0.08)`. For premier highlight elements, use an accent border in `rgba(201, 162, 77, 0.35)`.
- **Floating Controls & Modals**: Elevated via `box-shadow: 0 20px 48px -8px rgba(15, 42, 68, 0.16)`.

## Shapes

The design system adopts a balanced roundedness (`roundedness: 2`, `0.5rem` base border radius). This provides a gentle, modern architectural edge without appearing overly playful or bubbly.

- **Primary Cards & Modals**: `1rem` (`rounded-lg`) border radius, preserving clean geometric lines while softening viewport corners.
- **Badges, Compliance Tags & Chips**: `0.25rem` to `0.375rem`, referencing tangible metal plates and certification stamps.
- **WhatsApp Concierge Bubble**: Fully circular (`rounded-full`), visually detaching it from the structural rectangular grid to signal immediate utility.

## Components

### Buttons
- **Primary**: Solid navy background (`#0F2A44`), crisp white text (`#FFFFFF`), `0.5rem` border radius, horizontal padding of `1.75rem`, vertical padding of `0.875rem`. Hover state introduces a subtle warm lift and gold border accent (`#C9A24D`).
- **Secondary / Outline**: Transparent background, 1px navy border (`#0F2A44`), navy text. Hover shifts background to a delicate tint: `rgba(15, 42, 68, 0.04)`.
- **Gold Accent (VIP / Private Tour)**: Solid brushed gold (`#C9A24D`), dark navy text (`#0F2A44`), slight metallic sheen via linear gradient (`#D4AF37` to `#BF963E`).

### Property Cards
- Pure white container (`#FFFFFF`), `1rem` border radius, subtle structural border (`rgba(15, 42, 68, 0.08)`), and warm ambient shadow.
- Photography occupies the top edge with an aspect ratio of 16:10, clipped seamlessly to the container's top corners.
- Badges and compliance indicators float over the imagery with a `0.75rem` margin.
- Content body features the development title in Outfit, unit parameters (bedrooms, square footage) separated by fine hairline dividers, and pricing positioned at the base in Inter Semi-bold.

### Luxury Badges & Compliance Tags
- **Luxury Badges**: Subtle gold surface (`rgba(201, 162, 77, 0.12)`), solid gold border (`#C9A24D`), gold text (`#A8802F`), `label-caps` typography, `0.25rem` radius. Used for highlights such as "PENTHOUSE COLLECTION" or "WATERFRONT".
- **RERA Compliance Tags**: Institutional muted navy surface (`rgba(15, 42, 68, 0.06)`), 1px solid border (`rgba(15, 42, 68, 0.15)`), slate text (`#6C7A89`), displaying the verified registration number alongside a miniature official shield icon.

### Form Inputs
- Background: `#FFFFFF` or `#F4F1EA` on active canvas.
- 1px border using `rgba(15, 42, 68, 0.15)`. 
- Focus state: Border transitions to `#0F2A44` with a 2px outer glow of `rgba(201, 162, 77, 0.25)`.
- Labels styled with `label-sm` in slate (`#6C7A89`), floating with strict alignment to form edges.

### Floating WhatsApp Action
- Fixed floating action button situated at bottom-right (`2rem` from bottom and right viewport margins).
- Solid emerald container (`#25D366`), white icon, measuring `56px` diameter with complete circular radius (`rounded-full`).
- Elevated using deep ambient shadow (`box-shadow: 0 10px 24px rgba(37, 211, 102, 0.35)`).
- Desktop view includes an optional micro-banner greeting pill: "Inquire with Advisory" in off-white limestone and navy typography.