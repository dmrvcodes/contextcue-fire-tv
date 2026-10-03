# Demo media rights and attribution

## Work

- Title: _Big Buck Bunny_
- Copyright: Copyright © 2008 Blender Foundation
- Project site: https://www.bigbuckbunny.org/
- Source file: https://download.blender.org/demo/movies/BBB/bbb_sunflower_1080p_30fps_normal.mp4.zip
- License: Creative Commons Attribution 3.0
- License URL: https://creativecommons.org/licenses/by/3.0/

The CC BY 3.0 license permits sharing and adaptation with attribution. The
submission must preserve the attribution below in the public video description
and in a readable end card.

## Modifications

The ContextCue demo uses a 78.9-second excerpt from the official source. The
excerpt was:

- cut on scene boundaries;
- resized to 1280×720 H.264;
- presented without the original audio;
- accompanied by original ContextCue UI, timeline metadata, and explanatory
  text.

The excerpt can be rebuilt with:

```bash
scripts/cut-demo.sh <path-to-bbb_sunflower_1080p_30fps_normal.mp4>
npm run media:vtt
```

The repository's canonical media metadata and attribution are in
`src/media/demoPackage.json`. `assets/contextcue-demo.vtt` is generated timeline
context data and is checked against that file by `test/demoMedia.spec.ts`.

## Required attribution

```text
Video excerpt: Big Buck Bunny
Copyright © 2008 Blender Foundation | www.bigbuckbunny.org
Licensed under Creative Commons Attribution 3.0
https://creativecommons.org/licenses/by/3.0/
Modified for this demo: excerpted, resized to 1280×720, and presented without
the original audio.
```

## Submission restrictions

- Do not add third-party music.
- Do not add movie, streaming-service, or broadcaster trademarks to the demo.
- Do not imply that Blender Foundation or Amazon endorses ContextCue.
- Keep the attribution in the repository, demo end card, and public video
  description.
- If the media is replaced, document the new source, permission/license,
  attribution, and modifications before recording the final video.
