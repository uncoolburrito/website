# Handoff: Interactive Desk Scene (Polaroid Camera + Vinyl Turntable)

## Overview
An interactive "desk" for the home page of a personal site (Next.js + TypeScript, deployed on Vercel — `kramizr.vercel.app`). Two tactile 3D objects rest on a desk surface in the bottom area of the hero:

- **A retro Polaroid camera** — tap it to "pick it up"; it rises and flips to a live LCD selfie viewfinder. Take a photo → it prints out the top of the camera, slowly develops, and drops onto the desk as a draggable polaroid you can caption and download.
- **A vinyl turntable** — drag the "last listened to" Spotify card onto the platter and the record plays *in place*: it spins, the tonearm drops, the album cover appears on the label, and the visuals (pulsing rings, rising notes, kick/beat) react to the track's tempo/energy.

It coexists with the existing site hero ("Ramiz Rahman" / "i do things. some main quests, mostly side quests.") and the existing "i last listened to:" Spotify widget.

## About the Design Files
The file in this bundle (`Polaroid Camera.dc.html`) is a **design reference created in HTML/vanilla-JS** — a working prototype showing the intended look, motion, sound, and behavior. **It is not production code to drop in.** The task is to **recreate this in the existing Next.js + TypeScript app** using its established patterns (a `"use client"` React component, e.g. `src/app/components/DeskScene.tsx`).

The prototype is plain DOM manipulation + Web Audio + CSS 3D transforms. Most of it maps directly to a single client component: render the static markup as JSX, and keep the imperative bits (drag physics, the rAF print/develop loop, Web Audio, the beat scheduler, dynamically-spawned photos/notes) inside `useEffect`/`useRef`. None of it needs a 3rd-party library, though you may swap the hand-rolled drag/spring for Framer Motion if the codebase already uses it.

## Fidelity
**High-fidelity.** Final colors, typography, spacing, motion, and interactions. Recreate pixel-accurately. All exact values are below; the HTML file is the source of truth for anything ambiguous — open it in a browser to feel the motion/sound.

> Note: the prototype is built/tuned for the site's **dark theme**. The real site has 5 themes (dark, crimson, yellow, blush-light, + another dark/orchid). Object colors should ideally derive from theme tokens (see "Theming" below). The Polaroid body stays cream on all themes (a real Polaroid is always cream).

---

## Scene Layout
A full-bleed fixed container (the hero/desk stage). Z-index stack, back → front:
- `0` — **desk surface** (a CSS-perspective-tilted plane) + ambient light pool
- `1`–`5` — coffee-ring stain
- `6` — hero text block (name, tagline, prototype line)
- `16` — Spotify "last listened to" card (draggable)
- `18` — vinyl turntable
- `20` — Polaroid camera
- `30` — printed-photo layer (developed polaroids live here, pointer-events pass-through except the photos)
- `40`+ — dragged items get bumped above everything via an incrementing z counter; rising music notes
- `50` — "tidy up the desk" button (appears once photos exist)
- `70` — fullscreen viewfinder overlay

**Object placement (desktop):** card lower-left, turntable lower-center, camera lower-right — deliberately spread so silhouettes don't overlap. Responsive: <720px width treated as mobile (smaller photo sizes; objects will need to stack/scale for phone — 30% of traffic is mobile, so plan a phone layout).

---

## The Desk Surface (grounds everything)
A single tilted plane gives the "objects on a table" feel:
- Element spanning the lower area, `transform: perspective(900px) rotateX(64deg)`, `transform-origin: 50% 100%`.
- Background = three stacked layers: a warm radial light pool `radial-gradient(52% 56% at 50% 80%, rgba(156,122,88,.16), transparent 72%)`, faint vertical wood-grain `repeating-linear-gradient(91deg, rgba(255,255,255,.016) 0 1px, transparent 1px 10px)`, and a base gradient `linear-gradient(180deg,#0a0807 0%,#15110e 52%,#241b15 100%)`.
- `mask-image: linear-gradient(180deg, transparent 0%, #000 30%)` so the far (top) edge fades into the page background — no hard horizon line.
- Plus a soft purple-tinted floor pool near the very bottom.

---

## Object 1 — Polaroid Camera

### Structure & 3D
The camera is a **real 3D block**, not a tilted flat card. Critical detail learned the hard way: the depth, the flip, and the tilt must all live in **one `transform-style: preserve-3d` chain under a single `perspective`** — do NOT nest a second `perspective` wrapper between them or the whole thing flattens to a 2D image that's merely rotated.

Hierarchy:
- `outer` — positioned bottom-right; `perspective: 1500px`.
  - `camTilt` — `preserve-3d`; the resting/active transform (animated, `transition: transform .7s cubic-bezier(.34,1.06,.5,1)`).
    - contact shadow (blurred dark ellipse, `translateZ(-12px)`)
    - `flipInner` — `preserve-3d`, 200×182px; `transition: transform .8s cubic-bezier(.6,.02,.15,1)`; flip via `rotateY(0deg|180deg)`.
      - **front face** — the polaroid design; `backface-visibility:hidden`; `transform: translateZ(8px)`.
      - **back face** — the LCD viewfinder; `backface-visibility:hidden`; `transform: rotateY(180deg) translateZ(8px)`.
      - **12 stacked "depth" layers** — rounded-rects (200×182, radius 18) filling between the faces at `translateZ` from ~+5 down to ~-6 (built in JS), colored top `#ece5d4` → bottom `#ddd4bf`. These ARE the cream body thickness; the front/back faces cap them. Because they sit inside `flipInner`, they turn with the flip and never show as a separate floating layer.

### Resting vs Active transforms
- **Rest** (`cameraActive=false`): `rotateX(56deg) rotateZ(-9deg) scale(.6)` — lying on the desk, ~60% size (a camera is smaller than the turntable; this sells realism).
- **Active / picked up** (`cameraActive=true`): `rotateX(0deg) rotateZ(0deg) translateY(-28px) translateZ(72px)` — rises upright, lifts, and `translateZ` brings it toward the viewer so it grows ("picked up").

### Front face (the retro Polaroid look), 200×182, radius 18
Cream body `linear-gradient(158deg,#f7f4ec 0%,#ece6d8 52%,#ddd5c4 100%)`, `border:1px solid rgba(0,0,0,.14)`, soft inset highlights only (`inset 0 2px 1px rgba(255,255,255,.7), inset 0 -2px 5px rgba(0,0,0,.06)` — NO heavy drop shadow on the face; the desk contact shadow grounds it). Elements:
- **Rainbow stripe** (left, 13px wide): `linear-gradient(180deg,#2c9fd6 0 20%,#54b85a 20% 40%,#f3c233 40% 60%,#ef8b3b 60% 80%,#df4e39 80% 100%)`.
- **Lens** (92×92 circle, centered, shifted right of stripe): `radial-gradient(circle at 50% 38%,#34343a,#16161a 58%,#09090c)`, dark border, inset shadow; nested silver ring + blue glass `radial-gradient(circle at 40% 32%,#3d4f6e,#0b0f18 70%)` + a soft orchid glow that gently animates + a white highlight blur.
- **Flash window** (top-right, 36×15): `linear-gradient(#dfe6ea,#aeb7bd)`. Small red LED dot beside it (`#e0503a`, glowing).
- **Viewfinder bump** (top center, small dark rect).
- **Red shutter button** (bottom-right, 22px circle): `radial-gradient(circle at 40% 32%,#ff6b54,#c5331f)`.
- **"instant"** wordmark bottom-left, 8px, letter-spacing 3px, `rgba(60,55,52,.4)`.
- **Film slot** (bottom, dark recessed bar) — where prints exit.

### Back face = camera-back with recessed LCD, 200×182, radius 18
Same cream body. Contains:
- **Recessed LCD** (dark bezel `#0a0a0e`, radius 8, inset shadow) holding the live `<video>` (`object-fit:cover; transform:scaleX(-1)` for selfie mirror) with: an LCD sheen gradient, scanline overlay `repeating-linear-gradient(0deg,rgba(0,0,0,.13) 0 1px,transparent 1px 3px)`, inner vignette, a blinking red **REC** dot + "REC" label (top-left), a small status line (top-right), and a faint **"⇄ flip"** control (bottom-right, opacity .5→1 on hover) to switch front/back camera.
- **Button deck** (bottom, 48px row, space-between): retro **⤢ expand** button (cream, beveled) → opens fullscreen; red round **shutter**; cream **✕ close**.
- A white **flash overlay** (opacity 0; pulsed to 1 then faded on capture).

> The back face content is authored normally (NOT mirrored). The standard flip-card pattern (`flipInner` rotateY(180) + back face's own rotateY(180)) already un-mirrors it — do not add a counter-`scaleX(-1)` wrapper or all text renders backwards.

### Fullscreen viewfinder (z 70)
Tapping ⤢ shows a full-screen `#08070a` overlay: a large mirrored `<video>`, scanlines + vignette, top bar with blinking **REC** and a **"⤡ minimize"** button, and a big red shutter at the bottom. Shooting from here closes the overlay and prints, same as the inline shutter.

### Interaction flow
1. **Tap the resting camera** → `pickupSound()` (synth lift/clink) → `cameraActive=true`, tilt animates to Active (rises/grows) → after ~640ms `openViewfinder()`.
2. **openViewfinder** → flip to back (`rotateY(180)`), `getUserMedia({video:{facingMode}})` into the LCD video. On failure, fall back to a synthetic animated canvas stream (`canvas.captureStream`) drawing a moving gradient + framing reticle (so the ritual still demos with no camera).
3. **Capture** (inline or fullscreen shutter) → white flash + synth shutter sound (`ka-chunk`) → grab the current video frame to a 600×600 canvas (mirror for selfie), exit fullscreen if open, **stay on the back face**, then ~640ms later spawn the printing photo. (Do NOT flip back to front before printing — the photo must come out while the camera back is showing.)
4. **Print** — the photo feeds slowly **out of the top** of the camera over ~3.4s (motor whirr + roller-tick sounds), using a clip wrapper anchored at the camera's top edge with the photo translating from hidden→emerged; develop begins during print.
5. When fully out → reparent the photo to the photo layer, gently spring it onto the desk, then flip the camera to front and lay it back down to rest.
6. **Close** (✕) → flip to front, stop the stream, lay the camera back down.

### Printed photo (developed polaroid)
- Frame: cream `linear-gradient(#fcf9f2,#efe9dc)`, padding `5.5% 5.5% 21%` (thick bottom border), radius 3, drop shadow. Image is a square in the top area; caption sits on the bottom border.
- **Develop animation** (~13s, or faster if shaken): CSS filter ramps `brightness 2.15→1, contrast .34→1, saturate 0→1, sepia .55→0, blur 2.6px→0`, with a cyan "chemical" overlay (`screen` blend) and an SVG-noise grain overlay both fading out. **Shake to develop faster**: dragging quickly adds "shake energy" that speeds the develop rate.
- **Caption**: a `contenteditable` on the bottom border, font **Shadows Into Light Two**. On blur, each character is wrapped in a span with small random rotation / baseline / scale jitter so it reads hand-written, not typed. Same jitter is applied when rendering the downloaded PNG.
- **Drag/fling physics**: pointer drag with velocity tracking; on release, inertia with friction (`v *= 0.94/frame`) and soft edge-bounce (`v *= -0.42` at walls). Each grab bumps z to front.
- **Download** button (↓, appears on hover) — composites frame + image + jittered caption to a canvas and triggers a PNG download.
- **"tidy up the desk"** pill (top-right) appears once any photo exists; clears all photos.

### Sounds (all synthesized via Web Audio — no audio files)
- `pickupSound` — short filtered-noise swish + two soft sine "thunks".
- `shutterSound` — two noise bursts (bandpassed) + sine thunks = mechanical ka-chunk.
- `printSound(dur)` — sawtooth motor whirr (with vibrato LFO, lowpass) + repeating short noise "roller" ticks; a soft thunk when the print drops.
- AudioContext is created/resumed on the first user gesture (the camera tap).

---

## Object 2 — Vinyl Turntable

### Structure & 3D (same one-perspective rule)
- `outer` — positioned lower-center; width 252; contains the tilt assembly + flat hint labels (hints are kept OUTSIDE the tilt so text stays readable).
  - `perspective: 1500px` wrapper.
    - `vinylTilt` — `preserve-3d`; `transform: rotateX(56deg) rotateZ(4deg)`.
      - contact shadow (blurred ellipse, `translateZ(-8px)`).
      - **plinth** (252×210, radius 16): `linear-gradient(152deg,#272430 0%,#1a1820 60%,#121017 100%)`, inset highlight + bottom inset shadow. It has its own **stacked-depth extrusion** (13 layers, top `#211e29` → bottom `#08080c`, `translateZ` 0→ ~-29) giving a solid slab side — this is why the turntable reads more solid/flatter than the (chunkier) camera.
      - **platter recess** (184 circle, dark radial, inset shadow).
      - **record** (`vinylWrap` 174×174 → `vinylDisc`): grooves `repeating-radial-gradient(circle at 50% 50%,#161618 0 1.5px,#0b0b0d 1.5px 3.5px)` over `radial-gradient(circle at 40% 32%,#2b2b31,#07070a 74%)`, a rotating sheen `conic-gradient`, and the **label** (`vinylLabel`, center, 34% inset circle) with a spindle hole. Click the record = `tapRecord`.
      - **tonearm** — pivot (top-right) + arm + headshell; `transform-origin` at the pivot; rotates between rest `rotate(40deg)` (parked off the record) and playing `rotate(-4deg)` (needle on the outer groove); `transition: transform .9s`.
      - **start/stop knob** + a **pitch-slider** detail (bottom-right) for the "real player" look.

### Interaction flow
- **Click the record while stopped** → shows the hint **"drag the spotify widget here"** near the turntable for ~2.8s, then fades. (There is intentionally NO always-on hint.)
- **Drag the Spotify card onto the platter** → on release over the platter bounds, `playVinyl()`:
  - The card animates onto the record (translate to platter center + scale .18 + fade) and hides.
  - The **album cover** is shown on the record label (center) — in the prototype a placeholder `radial-gradient(62% 72% at 42% 36%,#62758e,#2e3b4c 42%,#11151e 82%,#070a10 100%)`. **In production, use the real cover the Spotify widget already pulls.**
  - Tonearm swings down, record spins (CSS `@keyframes spin` on `vinylDisc`, duration set per beat profile), beat visuals + audio start.
  - A drag-over **glow** highlights the record while a card hovers it (orchid ring/box-shadow).
- **Click the record while playing** → `stopVinyl()`: tonearm lifts, spin stops, label reverts to dark, audio stops, and the card flies back to its home spot.

### Beat-reactive animation (the key behavior)
On each play, one of four **tempo/energy profiles** is chosen (random in the prototype — **feed real values in production**, see below):

| profile | bpm | energy | spin (s) | accent color (rgb) |
|---|---|---|---|---|
| mellow  | 82  | 0.32 | 3.0  | `150,185,215` |
| groove  | 108 | 0.58 | 2.2  | `231,163,230` |
| upbeat  | 134 | 0.82 | 1.65 | `120,222,170` |
| frantic | 166 | 1.0  | 1.3  | `255,150,118` |

A beat scheduler runs at `60000/bpm` ms. On every beat (`beatTick`):
- **Kick** — synth sine drop `140→48 Hz`, gain scales with energy.
- **Cover pulse** — the label briefly scales to `1 + 0.16*energy` then eases back (the album cover "thumps").
- **Ring** — an expanding circle (`@keyframes ringOut`) in the profile accent color; size, border width, opacity, and speed scale with energy.
- **Notes** — `1 + round(energy*2)` music-note glyphs (♪♫♩♬) rise and fade (`@keyframes noteRise`), spread + size + speed scale with energy, colored in the accent.
- **Hi-hat** — on the offbeat for energy > 0.6 (a short high noise burst).

So mellow = slow spin, gentle sparse blue pulses; frantic = fast spin, dense fast warm pulses + hats. Spin duration also varies per profile.

### Sound
Synthesized only: a soft, sparse vinyl **crackle** loop (short bandpassed noise bursts, ~130ms interval, low gain) while spinning, plus the per-beat kick/hat. **No sustained drone** (a previous version had a chord pad — it was removed for being an annoying background hum; do not reintroduce a continuous tone). All audio stops cleanly on `stopVinyl`.

---

## Object 3 — Spotify "last listened to" card (draggable)
Matches the existing site widget. 272px wide, `rgba(38,34,42,.6)` bg, `border:1px solid rgba(231,163,230,.1)`, radius 16, `backdrop-filter: blur(6px)`. Layout: album-cover thumbnail (54px rounded square, the cover gradient) + text block: `LAST PLAYED` (10px, letter-spacing 2px, `#6f5a6d`), title (15px 700 `#cdbccb`), artist (12px `#9a7e98`), album (11px `#6f5a6d`). Label "i last listened to:" sits above it. The card is the drag source for the turntable; uses the same drag/fling/inertia helper as photos.

---

## Coffee Ring
Static, non-interactive anchor. Two overlapping **flattened** ellipses (wider than tall, since seen on a tilted surface) with `border` in `rgba(150,103,64,.10–.15)`, slight rotation. Sells "lived-in desk."

---

## Theming
Prototype is the **dark theme**. For the 5 real themes, derive object accents from the theme's ink/text color rather than hard-coding:
- Coffee ring, note/ring default accents, glows → theme accent at low opacity.
- Polaroid body stays cream on all themes (intentional).
- Turntable plinth stays dark on all themes (a turntable is dark) but could pick up a faint theme tint.
- The beat-profile accent colors can stay as-is (they represent track energy, not theme) or be blended toward the theme.

## Responsive
Desktop (70% of traffic) is primary and fully designed above. Mobile (30%): the three objects need a phone arrangement (stack vertically or shrink + reposition), the camera viewfinder should go near-fullscreen, and the drag-to-play should also support a **tap-vinyl-then-tap-card** path since long drags are awkward on touch. Touch already works via Pointer Events.

---

## Design Tokens (dark theme)
**Colors**
- Page bg: `#0f0e10` (radial `#16141a → #0f0e10 → #0b0a0c`)
- Heading orchid: `#e7a3e6`
- Subtitle mauve: `#9a7e98`; muted: `#6f5a6d`
- Polaroid cream: `#f7f4ec / #ece6d8 / #ddd5c4`; body side `#ece5d4 → #ddd4bf`
- Turntable plinth: `#272430 / #1a1820 / #121017`; side `#211e29 → #08080c`
- Desk: `#0a0807 / #15110e / #241b15`; light pool `rgba(156,122,88,.16)`
- Rainbow stripe: `#2c9fd6 #54b85a #f3c233 #ef8b3b #df4e39`
- Red shutter/REC: `#ff6b54 / #c5331f`, `#ff4b3a`
- Beat accents: see profile table.

**Typography**
- UI / hero: **Hanken Grotesk** (400–800). Hero name `clamp(38px,6.2vw,96px)` 800; tagline `clamp(15px,1.7vw,24px)` 500.
- Handwritten caption: **Shadows Into Light Two** (Google Fonts), with per-character jitter.

**Motion / easing**
- Camera pick-up: `transform .7s cubic-bezier(.34,1.06,.5,1)` (slight overshoot).
- Flip: `transform .8s cubic-bezier(.6,.02,.15,1)`.
- Tonearm: `transform .9s cubic-bezier(.5,.05,.2,1)`.
- Print feed: ~3.4s ease-out translate; develop ~13s; settle = light spring.
- Inertia: `velocity *= 0.94`/frame, wall bounce `*= -0.42`.

**Radii / shadows**
- Camera/back radius 18; turntable plinth 16; printed photo 3; card 16.
- Grounding is done with blurred contact-shadow ellipses on the desk + the desk's own shading — avoid heavy `box-shadow` drop shadows baked onto the 3D faces (they read as a dark wash on the object's side).

---

## State (suggested for the React port)
- `phase`: `idle | viewfinder | capturing | printing` (guards re-entry).
- `cameraActive`, `fullscreen`, `playing` booleans.
- `camLabel` (LCD status text).
- Photos: an array of models managed imperatively (each has position, velocity, develop progress, caption, DOM ref) driven by one shared `requestAnimationFrame` loop — keep this out of React state for perf; only flip a `hasPhotos` flag for the "tidy up" button.
- Vinyl `beat` profile object; a beat `setInterval`.
- AudioContext created lazily on first gesture.

## Production integration checklist
1. **Album cover** — replace the placeholder gradient on the card thumbnail and the record label with the real cover URL your Spotify widget already fetches.
2. **Beat profile** — replace the random profile with values derived from **Spotify's Audio Features API** (`tempo` → bpm, `energy`/`danceability` → energy) for the currently-shown track. Map them to spin duration, pulse size, note density, accent color.
3. **Photo wall (optional)** — the prototype fakes "submit so other visitors see it" with local state only. For a real shared wall, add a tiny storage backend (Vercel Blob/KV or Supabase free tier): POST the captured PNG, GET recent ones to seed the desk. Webcam capture + download are fully client-side and need no backend.
4. **Webcam** — works over HTTPS with camera permission; keep the synthetic-canvas fallback for denied/missing cameras.
5. **Performance** — respect `prefers-reduced-motion` (offer a static fallback), and pause the rAF/beat loops when the tab is hidden / the component is offscreen.

## Files
- `Polaroid Camera.dc.html` — the complete working prototype (open in a browser to feel motion + sound). It's a self-contained HTML file: markup near the top, the component logic in the `<script type="text/x-dc">` block at the bottom (a class with `renderVals()` returning refs/handlers + methods for all the behavior described above). Read this for any exact value not captured here.
