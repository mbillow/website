# marcbillow.com

A static site with no build step and no dependencies. Serve the folder and open it:

    python3 -m http.server

- `index.html`, `style.css`: the page.
- `scene.js`: the moving scenes, each one WebGL2 fragment shader. The canyon opens under the moon with a campfire in the gully; as you scroll, the sky turns, the sun comes up and the shadow slides down the rock. Then the stage lights come up on the talk, and the climb goes from night to daylight at the end.
- The route in the bottom right corner shows which section you are in, with an arrow at the top of the page to say there is more below. Its stops are the links in `.route` in `index.html`; `scene.js` moves it along.
- The project rooms are smaller shaders of the same kind: a flat-colour still plus one thing that moves. `laundry-drum.webp` (12 across, 8 down) and `kitchen-feed.webp` (8 across, 6 down) are sheets of frames. `garage-wire.webp` holds the charging cable: red is how far along it a point is, and green is the cable itself.
- `assets/share.jpg`: the link preview, a 1200 by 630 capture of the opening.
- `assets/`: painted layers and their data maps. In `land-map.webp`, red is nearness, green is water and blue is land. The canyon is five cut-outs, back to front: `far`, `wall-right`, `domes`, `wall-left`, `ridge`. The `-map` files that go with them hold two pictures each. Top: red and green are the direction the surface faces, and blue is how much to undo the photo's own light. Bottom: red is nearness, green is plants (or Marc, in `ridge-map`), and blue is sunlit rock.

Without WebGL2, or if a scene fails to load, the page shows still pictures instead. With reduced motion on, nothing moves by itself. The scenes draw at up to twice CSS resolution and about 8 megapixels. If a device stays below 20 frames a second they drop in steps, never below one pixel per CSS pixel.

The canyon is painted from Marc's own photos of Red Rock Canyon, outside Las Vegas. The climb is painted from a photo by Jason Traylor.

The project rooms are made-up scenes, not anyone’s house: modelled in 3D, then reduced to flat blocks of colour.

The script in the opening line is [Yellowtail](https://github.com/google/fonts/tree/main/apache/yellowtail) by Astigmatic, Apache License 2.0.
