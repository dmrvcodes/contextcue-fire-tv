import source from './demoPackage.json';

export interface TimelineCue {
  start: number;
  end: number;
  text: string;
  // Two-line "catch me up" summary of everything up to and including this cue.
  recap?: string;
  // Plain-language rewrite of `text`, reviewed with the cue itself.
  simple?: string;
  entities: string[];
}

// Single source of truth for the demo media package. The WebVTT track in
// assets/contextcue-demo.vtt is generated from the same file
// (`npm run media:vtt`) and checked against it in test/demoMedia.spec.ts.
export const demoMedia = source.media;

export const characters: Record<string, string> = source.characters;

// Each cue may only describe what is on screen by its own start time.
export const timeline: TimelineCue[] = source.cues;

export const attributionLine = `Video excerpt: ${demoMedia.attribution.work} · ${demoMedia.attribution.credit} · ${demoMedia.attribution.license}`;
