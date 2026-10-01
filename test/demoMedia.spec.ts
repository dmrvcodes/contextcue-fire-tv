/// <reference types="node" />
import {readFileSync} from 'fs';
import {join} from 'path';
import {characters, demoMedia, timeline} from '../src/media/demoMedia';

// Milliseconds, so float rounding cannot hide or fake a mismatch.
const parseTimestamp = (value: string) => {
  const [hh, mm, ss] = value.split(':');
  return Math.round((Number(hh) * 3600 + Number(mm) * 60 + Number(ss)) * 1000);
};

const parseVtt = (vtt: string) =>
  vtt
    .split(/\n\n+/)
    .slice(1)
    .map(block => {
      const lines = block.trim().split('\n');
      const timingIndex = lines.findIndex(line => line.includes('-->'));
      const [start, end] = lines[timingIndex].split(' --> ');
      return {
        start: parseTimestamp(start),
        end: parseTimestamp(end),
        text: lines.slice(timingIndex + 1).join('\n'),
      };
    });

describe('demo media package', () => {
  it('ships a WebVTT track identical to the engine timeline', () => {
    const vtt = readFileSync(join(__dirname, '..', 'assets', 'contextcue-demo.vtt'), 'utf8');
    expect(vtt.startsWith('WEBVTT')).toBe(true);
    expect(parseVtt(vtt)).toEqual(
      timeline.map(({start, end, text}) => ({
        start: Math.round(start * 1000),
        end: Math.round(end * 1000),
        text,
      })),
    );
  });

  it('covers the video with contiguous, non-overlapping cues', () => {
    expect(timeline[0].start).toBe(0);
    timeline.forEach((cue, index) => {
      expect(cue.end).toBeGreaterThan(cue.start);
      if (index > 0) {
        expect(cue.start).toBe(timeline[index - 1].end);
      }
    });
    expect(timeline.at(-1)?.end).toBe(demoMedia.durationSeconds);
  });

  it('only names characters that are already tagged by that cue', () => {
    const allNames = Object.keys(characters);
    const seen = new Set<string>();
    timeline.forEach(cue => {
      cue.entities.forEach(entity => {
        expect(allNames).toContain(entity);
        seen.add(entity);
      });
      const prose = `${cue.text} ${cue.simple ?? ''}`;
      allNames
        .filter(name => prose.includes(name))
        .forEach(name => expect(seen.has(name)).toBe(true));
    });
  });

  it('carries license attribution', () => {
    expect(demoMedia.attribution.credit).toMatch(/Blender Foundation/);
    expect(demoMedia.attribution.license).toMatch(/Attribution 3\.0/);
  });
});
