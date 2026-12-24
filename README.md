# Karthik portfolio

A static website: plain HTML, CSS and JavaScript. No framework, no build step, no backend. Render serves the folder as it is.

To look at it on your own computer, run `python3 -m http.server` in this folder and open http://localhost:8000. Opening `index.html` by double-clicking will not work, because browsers block JavaScript modules on `file://`.

## Where things are

- `index.html`: the homepage, one 3D tree through four seasons.
- `internship.html`, `certificates.html`, `all-projects.html` and one page for each project.
- `seasons/projects.js`: the project list for the lanterns. Set `featured: true` to hang a project on the tree (8 at most).
- `seasons/shared.css`, `bar.js`, `sway.js`, `cablecars.js`, `scrollbar.js`, `leaves.js`: the header, the footer cable cars, the scroll bar and the leaves between pages.
- `seasons/pages.css`, `pages.js`: the inner pages.
- `seasons/scenery.js`: the trees and clouds that the drawn pictures share.
- `seasons/scenes.js`: the drawn picture at the top of each page. They play by themselves until someone takes over.
- `seasons/TreeScene.js` and the files it imports: the 3D homepage.
- `assets/thumbs/`: small project pictures, 640 px wide, named after each page.

After changing a CSS or JavaScript file, raise the `?v=` number where it is linked so returning visitors get the new one.

## Slower devices

`seasons/leaves.js` picks one of four levels from the device and its connection, watches the frame rate and steps down if it drops. Lower levels draw fewer leaves and blades of grass at a lower resolution; the content never changes. Reduced motion and browsers without WebGL get a still version.

## Credits

- Outpost 07 was made by Team Ctrl-Alt-Del. The game pictures and trailer come from the [team's shared files](https://github.com/bigbobopenguin-abc/andrea-portfolio/tree/main/static/images/outpost-07). [Play the game](https://www.roblox.com/games/132913017394841/Outpost-07-Junior-Astronaut-Mission).
- Font and icon licences are in `THIRD_PARTY_LICENSES.txt`.
