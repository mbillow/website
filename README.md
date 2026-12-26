# marcbillow.com

A static site with no build step and no dependencies. Serve the folder and open it:

    python3 -m http.server

- `index.html`, `style.css`: the page.
- `scene.js`: the three moving paintings, each one WebGL2 fragment shader. The canyon gets first light as the page opens and falls to night as you scroll, the stage lights come up on the talk, and the climb goes from golden hour to night at the end.
- `assets/share.jpg`: the link preview, a 1200 by 630 capture of the opening.
- `assets/`: painted layers and their data maps. In `land-map.webp`, red is nearness, green is water and blue is land. In `canyon-map.webp`, red is nearness, green is plants and blue is sunlit rock.

Without WebGL2 the page shows `still.webp`, `speaker.webp` and `canyon.webp`. With reduced motion on, nothing moves by itself. The scenes draw at the screen's own resolution and soften slightly only below 20 frames a second.

The climbing photo is by Jason Traylor.
