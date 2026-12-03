# Haris Majeed Raja

My portfolio. I'm an AI engineer at MLBench in Lahore, working on computer vision, document AI and RAG systems.

**Live:** https://harismajeed05.github.io/portfolio/

## What it is

One page and a page per project. Every project has a live simulation of how it behaves: a 3D Furuta pendulum with a real LQR controller, a kitchen with tracked people and a hygiene index, a rice belt with graded grains, a compiler that really lexes, parses and emits code, and so on. The hero portrait is my photo as a grid of small pixels. They scatter away from the cursor, ripple on click, and turn into a terrain as you scroll. The text is plain HTML, so it is readable, searchable and indexable without any JavaScript. A colour scheme switcher in the nav changes the whole site and the simulations with it.

## How it's built

Astro (static output), plain CSS, GSAP with ScrollTrigger and SplitText, Lenis for smooth scroll and ogl for all WebGL. Fonts are self-hosted (Bricolage Grotesque, Instrument Sans and JetBrains Mono), so the page makes no third-party requests.

- **Simulations.** `src/sim/mount.ts` lazy-loads one module per project when it scrolls into view, shares one animation loop, pauses off screen and falls back to a short message if WebGL is missing. 3D scenes use `gl3d.ts` (lit meshes, lines, orbit camera, label projection), 2D ones use `c2d.ts`. Stages, readouts and logs are the same shell for every project.
- **Honest numbers.** Simulations are labelled as simulations. Only figures from my resume are shown as real results.
- **Text first.** The 3D code loads after the page paints. With no WebGL, a software renderer or reduced motion, the page shows my photo and skips the effects.
- **SEO.** Per-page titles, descriptions and canonical URLs, Open Graph and Twitter tags, JSON-LD (Person, WebSite, ProfilePage, breadcrumbs, project pages), a sitemap, `robots.txt` and `llms.txt` generated from the same data as the pages.

## Run it

```bash
npm install
npm run dev       # http://localhost:4321/portfolio/
npm run build     # static site in dist/
npm run preview
```

The base path `/portfolio` is set in `astro.config.mjs`.

## Editing the content

All copy lives in `src/data.ts`: my details, experience, skills and projects. Add an object to `PROJECTS` with a `scene` id and `stages`, and it gets a row in the index, a page with its simulation, a sitemap entry and a line in `llms.txt`. The scene id is the file name in `src/sim/scenes/`. The first three projects show a compact simulation on the home page.

Resumes are the four PDFs in `public/resumes/`. Replace a file and keep its name.

## Layout

```
src/
  data.ts            all content
  layouts/Base.astro head, SEO tags, nav
  pages/             index, work/[slug], llms.txt, 404
  components/Sim.astro  simulation markup
  scripts/scene.ts   the hero portrait and its scroll morph
  scripts/loader3d.ts  the 3D network on the loading screen
  scripts/main.ts    loader, scroll, reveals, themes, wiring
  sim/               engine (mount, gl3d, c2d, figure) and scenes/
  styles/global.css  tokens and every section
public/              portrait, share image, resumes, robots.txt
```
