// Generates assets/contextcue-demo.vtt from src/media/demoPackage.json.
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';

const root = new URL('../', import.meta.url);
const source = JSON.parse(readFileSync(new URL('src/media/demoPackage.json', root), 'utf8'));

const timestamp = seconds => {
  const ms = Math.round(seconds * 1000);
  const hh = String(Math.floor(ms / 3600000)).padStart(2, '0');
  const mm = String(Math.floor(ms / 60000) % 60).padStart(2, '0');
  const ss = String(Math.floor(ms / 1000) % 60).padStart(2, '0');
  const mmm = String(ms % 1000).padStart(3, '0');
  return `${hh}:${mm}:${ss}.${mmm}`;
};

const blocks = source.cues.map(
  (cue, index) => `${index + 1}\n${timestamp(cue.start)} --> ${timestamp(cue.end)}\n${cue.text}`,
);

mkdirSync(new URL('assets/', root), {recursive: true});
writeFileSync(
  new URL('assets/contextcue-demo.vtt', root),
  `WEBVTT - ${source.media.title}\n\n${blocks.join('\n\n')}\n`,
);
console.log(`Wrote ${blocks.length} cues to assets/contextcue-demo.vtt`);
