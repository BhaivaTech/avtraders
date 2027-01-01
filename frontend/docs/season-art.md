# One Crop, One Season — environment asset

Asset: `public/images/season/farm-dawn-v1.jpg`

Generated with the built-in `image_gen` tool. The original was inspected and
exported as an optimized JPEG at quality 88. The live plant, soil detail,
lighting, leaf stress, growth and grain heads are rendered by the project's
dependency-free WebGL renderer; they are not baked into this image.

## Final generation prompt

Use case: photorealistic-natural. Asset type: widescreen cinematic website environment plate for AV Traders Agri Clinic, Karnataka. Create an original photorealistic high-end agricultural landscape / film still, 1536x1024 landscape. Ground-level macro camera, shallow depth of field: richly detailed dark brown cultivated earth across the bottom quarter, distant natural Karnataka farm fields and scattered mature neem and mango trees along a low horizon, warm early-morning sun from upper right and soft volumetric sunbeams through trees, atmospheric mist and natural bokeh. Center and right-center foreground is empty dark soil where a separate interactive 3D plant will be composited. Do NOT depict a main foreground plant or seed. Left half considerably darker and uncluttered to accommodate cream-colored webpage headings. Deep forest green shadows, realistic earthy browns and warm amber highlights. Believable tree canopies, photographic depth, premium quiet agri-tech brand mood. Not illustration, not cartoon, no text, no logos, no UI, no borders, no people, no buildings, no machinery. Strong photographic materials and lighting, subtle film grain. Natural realistic composition.

## Implementation

- `CinematicSeason.jsx`: five scroll chapters, navigation, the frame loop,
  motion preferences, visibility and lifecycle management.
- `CinematicSeason.css`: full-screen compositions, light, mist and text reveals.
- `seasonWebGL.js`: live crop, underground view, field, dust, rain and camera.
- `SeasonStory.jsx`: static SVG fallback when WebGL is unavailable.

The background trees are photographic imagery with subtle scroll parallax;
everything in the foreground is live 3D geometry. Scroll drives the season
(0-1). A gentle breeze keeps running at about 30 frames a second while the
story is on screen. Slow devices get a lower resolution, then no idle movement.
Visitors who prefer reduced motion see a still harvest scene.

The magnifier in chapter three is a second, zoomed render of the same leaf.

The magnifier in chapter two is a separate small scene (`rootCloseUp`): a root,
helpful microbes (green rods, clusters and fungal threads) that settle on it,
and harmful ones (red spiky cells and crescent-shaped Fusarium-like spores) that
are kept outside. It is an illustration, not to scale.

Soil detail comes from one small texture made in code at start-up (`soilPixels`),
which is smoother and much lighter than calculating it for every pixel.
