# Karthik portfolio

A static website: plain HTML, CSS and JavaScript. No framework, no build step, no backend. Render serves the folder as it is.

To look at it on your own computer, run `python3 -m http.server` in this folder and open http://localhost:8000. Opening `index.html` by double-clicking will not work, because browsers block JavaScript modules on `file://`.

## Where things are

- `index.html`: the homepage, one 3D tree through four seasons.
- `internship.html`, `certificates.html`, `all-projects.html` and one page for each project.
- `seasons/projects.js`: the project list for the lanterns. Set `featured: true` to hang a project on the tree (8 at most).
- `seasons/shared.css`, `bar.js`, `sway.js`, `train.js`, `scrollbar.js`, `leaves.js`: the header, the footer train, the scroll bar and the leaves between pages.
- `seasons/pages.css`, `pages.js`: the inner pages.
- `seasons/scenes.js`: the drawn picture at the top of each page. They play by themselves until someone takes over.
- `seasons/TreeScene.js` and the files it imports: the 3D homepage.
- `assets/thumbs/`: small project pictures, 640 px wide, named after each page.

After changing a CSS or JavaScript file, raise the `?v=` number where it is linked so returning visitors get the new one.

## Slower devices

`seasons/leaves.js` picks one of four levels from the device and its connection, watches the frame rate and steps down if it drops. Lower levels draw fewer leaves and blades of grass at a lower resolution; the content never changes. Reduced motion and browsers without WebGL get a still version.

## Sources, permissions and remaining dependencies

- Team gameplay image repository: https://github.com/bigbobopenguin-abc/andrea-portfolio/tree/main/static/images/outpost-07
- Team submission: https://www.spaceappschallenge.org/2026/find-a-team/ctrl-alt-del/?tab=project (availability not verified). Game: https://www.roblox.com/games/132913017394841/Outpost-07-Junior-Astronaut-Mission . The original trailer link is retained; playback was not verified. Shared project context: https://andrea-lee-portfolio.onrender.com/projects/lunar-expedition.html .
- Uiverse inspiration: https://uiverse.io/elements ; hover-button reference https://uiverse.io/satyamchaudharydev/rude-wolverine-24 . Original CSS and JS implement similar interactions independently; no new third-party component source was imported or claimed. Keep THIRD_PARTY_LICENSES.txt.
- Earlier project numbering 01–06 is an assumed chronological sequence, not independently established completion dates. NASA remains 07 and the latest, as requested.
- The AEIS Book Prize was not found in the supplied certificate files, so it was not newly claimed. No trained ML model or raw sensor dataset was supplied. Existing demos use documented results, not invented inference.
