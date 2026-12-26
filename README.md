# marcbillow.com

A static site with no build step and no dependencies. Serve the folder and open it:

    python3 -m http.server

- `index.html`, `style.css`: the page.
- `scene.js`: the moving scenes, each one WebGL2 fragment shader. The canyon opens under the moon with a campfire in the gully; as you scroll, the sky turns, the sun comes up and the shadow slides down the rock. Then the stage lights come up on the talk, and the climb goes from night to daylight at the end.
- The project rooms are smaller shaders of the same kind: a rendered still plus one thing that moves. `laundry-drum.webp` and `kitchen-feed.webp` are 48-frame sheets, 8 across and 6 down. `garage-wire.webp` holds the charging cable: red is how far along it a point is, and green is the cable itself.
- `assets/share.jpg`: the link preview, a 1200 by 630 capture of the opening.
- `assets/`: painted layers and their data maps. In `land-map.webp`, red is nearness, green is water and blue is land. The canyon is five cut-outs, back to front: `far`, `wall-right`, `domes`, `wall-left`, `ridge`. The `-map` files that go with them hold two pictures each. Top: red and green are the direction the surface faces, and blue is how much to undo the photo's own light. Bottom: red is nearness, green is plants (or Marc, in `ridge-map`), and blue is sunlit rock.

Without WebGL2 the page shows still pictures instead. With reduced motion on, nothing moves by itself. The scenes draw at the screen's own resolution and soften slightly only below 20 frames a second.

The canyon is painted from Marc's own photos of Red Rock Canyon, outside Las Vegas. The climb is painted from a photo by Jason Traylor.

The project rooms are generic 3D scenes, not anyone’s house. They use two models from the [Khronos glTF sample assets](https://github.com/KhronosGroup/glTF-Sample-Assets), both [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): Car Concept and Diffuse Transmission Plant, © 2024 Darmstadt Graphics Group GmbH, by Eric Chadwick (plant based on a public-domain model by Rico Cilliers). Both were re-lit and rendered as part of the scenes.

The script in the opening line is [Yellowtail](https://github.com/google/fonts/tree/main/apache/yellowtail) by Astigmatic, Apache License 2.0.
