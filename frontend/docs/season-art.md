# One Crop, One Season — environment asset

Asset: `public/images/season/farm-dawn-v1.jpg`

Generated with the built-in `image_gen` tool. The original was inspected and
exported as an optimized JPEG at quality 88. The live plant, soil detail,
lighting, leaf stress, growth and grain heads are rendered by the project's
dependency-free WebGL renderer; they are not baked into this image.

## Final generation prompt

Use case: photorealistic-natural. Asset type: widescreen cinematic website environment plate for AV Traders Agri Clinic, Karnataka. Create an original photorealistic high-end agricultural landscape / film still, 1536x1024 landscape. Ground-level macro camera, shallow depth of field: richly detailed dark brown cultivated earth across the bottom quarter, distant natural Karnataka farm fields and scattered mature neem and mango trees along a low horizon, warm early-morning sun from upper right and soft volumetric sunbeams through trees, atmospheric mist and natural bokeh. Center and right-center foreground is empty dark soil where a separate interactive 3D plant will be composited. Do NOT depict a main foreground plant or seed. Left half considerably darker and uncluttered to accommodate cream-colored webpage headings. Deep forest green shadows, realistic earthy browns and warm amber highlights. Believable tree canopies, photographic depth, premium quiet agri-tech brand mood. Not illustration, not cartoon, no text, no logos, no UI, no borders, no people, no buildings, no machinery. Strong photographic materials and lighting, subtle film grain. Natural realistic composition.

## Implementation

- `CinematicSeason.jsx`: five scroll chapters, navigation, motion preferences,
  visibility and lifecycle management.
- `CinematicSeason.css`: full-screen desktop and mobile compositions.
- `seasonWebGL.js`: live crop meshes, materials, lighting, camera and disposal.
- `SeasonStory.jsx`: static SVG fallback when WebGL is unavailable.

The background trees are photographic imagery with subtle scroll parallax;
the foreground crop is live 3D geometry.
