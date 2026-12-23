# Haris Majeed Raja

My portfolio. I'm a Computer Vision Engineer at Orzeh Technologies and an AI Engineer at MLBench, in Lahore, Pakistan.

**Live:** https://harismajeed05.github.io/portfolio/

## What it is

The whole site is filmed in one deep teal. Hot colours only exist in one place: inside the box where a model is looking.

- **My photo loads as pixels.** It starts at a few big squares and gets sharp while the page loads. The face points, the hand points and the distance picture inside the box were measured on that same photo.
- **Every project is a scene of the real job.** Someone wipes a table under a ceiling camera, someone washes their hands and puts gloves on next to a small TV box, players run on a pitch, two athletes fight on a mat. Scrolling cuts between them.
- **You can point the model.** The box follows the pointer and shows the machine view of whatever is under it. On project pages you can also turn the scene and switch the full picture to the model view.
- **Hygiene AI you can touch.** On its project page the pointer is a hand on the table. Touches leave heat, and the cloth cleans only what it really wiped. It also works with your real hand through the webcam.
- **Real motion.** Nobody is animated by hand. The kicks, the running and the work at the counter are recordings of real people, and the football players stand where my own tracker measured them. It is only positions, no footage and no names.
- **One wheel for everything else.** Smaller projects and public repos sit on a wheel. One step of the mouse wheel is one project, and a small animation next to it shows what the project does.

## How it's built

Astro (static output), plain CSS, three.js for the 3D, GSAP and Lenis for motion and scrolling. The font is Zalando Sans, self-hosted. The page makes no third-party requests. The one exception is the webcam button on the Hygiene AI page: it loads MediaPipe after a click, and the video never leaves the browser.

- `src/film/` has the scenes. `stage.ts` is the camera and the film look, `look.ts` the materials, `human.ts` the people, and there is one file for each scene.
- `src/scripts/home.ts` and `case.ts` connect scrolling to the film. `boxes.ts` is the detector, `drum.ts` the wheel, `motion.ts` the text and page transitions.
- `src/film/moves.ts` plays the recorded movements in `public/data/*.bin`.
- `src/sim/` has the small simulations (`minis.ts` has the little pictures for the wheel), `src/gl/` three older scenes for smaller projects.
- The resolution drops by itself on slower devices, and nothing is drawn while the tab is hidden.
- With reduced motion or without WebGL the scenes are still pictures (`public/shots/`). Without JavaScript everything is still readable.

## Run it

```bash
npm install
npm run dev       # http://localhost:4321/portfolio/
npm run build     # static site in dist/
```

The base path `/portfolio` is set in `astro.config.mjs`. A push to `main` deploys to GitHub Pages.

## Editing the content

- `src/styles/global.css`: the colours are the first line. `--f0`, `--f1` and `--f2` colour the film, `--k` the dark parts of the page.
- `src/data.ts`: my details, jobs, skills and projects. A new project gets its own page, a sitemap entry and a line in `llms.txt`.
- `src/work.ts`: the six big projects and their short texts, in the order of the home page.
- `src/repos.ts`: the public repos on the wheel.
- `src/seo.ts` has the title and text that search results show for every project, `src/updated.mjs` has the date I last changed the content (the sitemap uses it), and `public/og/` has one share picture per project.
- `public/resumes/`: the four PDFs. Replace a file and keep its name.

## Credits

The 3D objects, textures and the studio light are from [Poly Haven](https://polyhaven.com) (CC0). I changed the label on the bottle. The people start from the [MakeHuman](https://static.makehumancommunity.org) base body (CC0), and I generated their clothes. The fight and the running are from the [Open Motion Project](https://accad.osu.edu/research/motion-lab/system-data) by ACCAD, The Ohio State University ([CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)), cut, joined and moved to my figures by me. The work at the counter and the ball kick are from the CMU motion capture database (mocap.cs.cmu.edu, I used the [BVH conversion](https://github.com/una-dinosauria/cmu-mocap)), a database created with funding from NSF EIA-0196217. [Zalando Sans](https://github.com/zalando/sans) is under the Open Font License. The distance picture was made with Depth Anything V2 Small and the face, body and hand points with MediaPipe (both Apache 2.0).
