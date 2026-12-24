# Haris Majeed Raja

My portfolio. I'm a Computer Vision Engineer at Orzeh Technologies and an AI Engineer at MLBench, in Lahore, Pakistan.

**Live:** https://harismajeed05.github.io/portfolio/

## What it is

A gallery of sunlit concrete, built in 3D. You walk through it by scrolling. There is concrete, and there is one colour that marks what a camera should notice. The colour follows the sun: ochre in the morning, vermilion at noon, crimson in the evening, plum at night.

- **Every project is a room.** Someone works at a table, someone washes their hands next to a small TV box, a real youth match runs on a table, two athletes fight, a marble head has the wrong mouth, rice falls and sorts itself. The sun moves from morning to night on the way.
- **The people are made of slabs, and they really move.** Nobody is animated by hand. The walking, the kicks and the work at the counter are recordings of real people, and the football players stand where my own tracker measured them. It is only positions, no footage and no names.
- **My photo is made of slats.** It arrives as the depth map a machine sees, then a wave turns every slat to the photo and I step out of the frame. Under the pointer the slats turn back. The face points, hand points and depth were measured on that same photo, and the photo itself is never bent.
- **The words are on the walls.** They stay where they are when the camera moves on, and the next wall covers them.
- **The pointer is a detector.** It locks onto letters, pots, stools and buttons and names them. A click sends a scan through the room, and the boxes lock on after it has passed. On the first visit it reads my name letter by letter.
- **Tracking you can follow.** Skeletons with the knee angle and the height of a kick, finger joints at the sink, trails and possible passes on the pitch, and several rice grains judged at once.
- **See what the model sees.** One button turns the building into a drawing where only the things a model looks for are lit.
- **Rooms are printed.** When a room loads, it builds itself layer by layer, like a 3D print.
- **Hygiene AI you can touch.** On its project page the pointer is a hand on the table. Touches leave marks, and the cloth cleans only what it really wiped. It also works with your real hand through the webcam.
- **Every project tells its story.** 36 project pages, and each has its own 3D model that acts out the text. A chapter is a headline and a few sentences, and when it starts the camera moves and the model does what the words say. Every number and every decision in them comes from the project itself.
- **A loading screen that works.** A detector looks for letters while my name is printed layer by layer. The number is the real progress, and it leaves as soon as the room is ready.
- **A one minute tour.** The page walks through all rooms by itself until somebody touches anything.
- **Notes.** Short technical notes, one idea each, about a minute to read.
- **A live detector.** On `/detector/` the camera finds objects and hands and counts real touches, on the visitor's own device.
- **One long wall for everything else.** 36 smaller projects hang there as prints, and their colour is their kind. At night the pointer is a torch.

## How it's built

Astro (static output), plain CSS, three.js for the 3D, GSAP and Lenis for motion and scrolling. The font is Familjen Grotesk, self-hosted. The page makes no third-party requests, with two exceptions. The webcam buttons (Hygiene AI page and `/detector/`) load MediaPipe after a click, and the video never leaves the browser. And every page view is counted once by GoatCounter, without cookies and without names.

The light is not calculated in the browser. I built the rooms with Python in Blender, traced the light there, and the site only shows the result. That is why it looks like a photo and still runs on a phone. Only the people are lit live, and their shadows are taken out of the baked sunlight.

- `src/world/` is the building. `world.ts` has the rooms, the camera and the drawing, `mats.ts` the surfaces and the machine view, `exhibits.ts` everything that moves, `human.ts`, `moves.ts` and `worker.ts` the people.
- `src/track.ts` says how long every room stays on screen and has the colours of the page. The colours of the 3D things are `PAINT` in `world.ts`.
- `src/scripts/home.ts` and `case.ts` connect the pages to the building, `marks.ts` draws the boxes, skeletons and trails, `eye.ts` is the pointer that finds things, `page.ts` the text motion and the page changes.
- `src/world/pieces.ts` and `src/world/models/` are the models of the project stories. A model is a function that says where its pieces are in every chapter, and the pieces glide there. `src/stories.ts` has the text and the camera for each chapter.
- `load.ts` is the loading screen, `count.ts` the visitor counter, `detector.ts` the live detector.
- `src/sim/` has the small simulations on the pages of the smaller projects.
- `tools/blender/` builds and bakes the rooms, `tools/figures/` makes the head and the players, `tools/prints/` the prints, `tools/pictures.mjs` the still pictures and share pictures.
- Rooms load one after the other, the one you are in comes first. The resolution drops by itself on slower devices, and nothing is drawn while the tab is hidden.
- With reduced motion or without a graphics chip the rooms are still pictures (`public/still/`). Without JavaScript everything is still readable.

## Run it

```bash
npm install
npm run dev       # http://localhost:4321/portfolio/
npm run build     # static site in dist/
```

The base path `/portfolio` is set in `astro.config.mjs`. A push to `main` deploys to GitHub Pages.

## Editing the content

- `src/styles/global.css`: the colours are in the first block.
- `src/data.ts`: my details, jobs, skills and projects. A new project gets its own page, a sitemap entry and a line in `llms.txt`.
- `src/work.ts`: the six big projects and their short texts, in the order of the home page.
- `src/stories.ts`: the chapters of every project page. `src/notes.ts`: the notes.
- `src/repos.ts`: the public repos on the long wall. The order must match the print sheet in `public/g/prints.webp`.
- `src/seo.ts` has the title and text that search results show for every project, `src/updated.mjs` has the date I last changed the content (the sitemap uses it), and `public/og/` has one share picture per project.
- `COUNTER` in `src/data.ts` turns my private visitor numbers on, and an empty text turns them off. It is the code name of a free [GoatCounter](https://www.goatcounter.com) account, and only I can see the numbers there. Opening the site once with `?me` at the end of the address stops counting my own visits on that device, `?notme` starts it again.
- `public/resumes/`: the four PDFs. Replace a file and keep its name.

## Credits

The concrete, the marble head and the small kitchen objects are from [Poly Haven](https://polyhaven.com) (CC0). I cut the head into slabs. The people start from the [MakeHuman](https://static.makehumancommunity.org) base body (CC0), and I generated their clothes. The fight, the walking and the running are from the [Open Motion Project](https://accad.osu.edu/research/motion-lab/system-data) by ACCAD, The Ohio State University ([CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)), cut, joined and moved to my figures by me. The work at the counter is from the CMU motion capture database (mocap.cs.cmu.edu, I used the [BVH conversion](https://github.com/una-dinosauria/cmu-mocap)), a database created with funding from NSF EIA-0196217. [Familjen Grotesk](https://github.com/Familjen/Familjen-Grotesk) is under the Open Font License. The face, arm and hand points on my photo were measured with MediaPipe and the depth with Depth Anything V2 Small (both Apache 2.0).
