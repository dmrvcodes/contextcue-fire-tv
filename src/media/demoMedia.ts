import source from './demoPackage.json';

export interface TimelineCue {
  start: number;
  end: number;
  text: string;
  // Two-line "catch me up" summary of everything up to and including this cue.
  recap?: string;
  entities: string[];
}

// Single source of truth for the demo media package. The WebVTT track in
// assets/contextcue-demo.vtt is generated from the same file
// (`npm run media:vtt`) and checked against it in test/demoMedia.spec.ts.
// `vod` has a known length (scrubber + Watched/Upcoming bar); `live` is a
// broadcast with no end, where the boundary is simply "what has aired so far".
export type MediaKind = 'vod' | 'live';

export const demoMedia = {...source.media, kind: source.media.kind as MediaKind};

export const characters: Record<string, string> = source.characters;

// Each cue may only describe what is on screen by its own start time.
export const timeline: TimelineCue[] = source.cues;

export const attributionLine = `Video excerpt: ${demoMedia.attribution.work} · ${demoMedia.attribution.credit} · ${demoMedia.attribution.license}`;
