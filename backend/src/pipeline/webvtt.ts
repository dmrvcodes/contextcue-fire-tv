export interface ParsedWebVttCue {
  id: string;
  start: number;
  end: number;
  text: string;
}

const TIMESTAMP = /^(?:(\d{2,}):)?(\d{2}):(\d{2}\.\d{3})$/;

const parseTimestamp = (value: string) => {
  const match = TIMESTAMP.exec(value.trim());
  if (!match) {
    throw new Error(`unsupported WebVTT timestamp: ${value}`);
  }
  const [, hours = '0', minutes, seconds] = match;
  const parsed = Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds);
  if (!Number.isFinite(parsed) || parsed < 0 || Number(minutes) > 59 || Number(seconds) >= 60) {
    throw new Error(`invalid WebVTT timestamp: ${value}`);
  }
  return parsed;
};

const normalizeText = (value: string) =>
  value
    // Voice/style markup belongs to the caption rendering layer, not model context.
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Parses only the portable WebVTT subset needed by catalog ingest. The result
 * deliberately keeps each timed source unit independent: later text is never
 * supplied to an earlier summary generation call.
 */
export const parseWebVtt = (input: string): ParsedWebVttCue[] => {
  const normalized = input.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
  if (!normalized.startsWith('WEBVTT')) {
    throw new Error('WebVTT input must begin with WEBVTT');
  }
  const cues: ParsedWebVttCue[] = [];
  let previousEnd = -1;
  normalized
    .split(/\n{2,}/)
    .slice(1)
    .forEach((block, index) => {
      const lines = block
        .split('\n')
        .map(line => line.trim())
        .filter(Boolean);
      const timingIndex = lines.findIndex(line => line.includes('-->'));
      // Skip VTT metadata blocks such as NOTE/STYLE/REGION; cue blocks require
      // both a timing line and text after it.
      if (timingIndex < 0) {
        return;
      }
      const [from, toWithSettings] = lines[timingIndex].split('-->').map(part => part.trim());
      const [to] = toWithSettings.split(/\s+/);
      const start = parseTimestamp(from);
      const end = parseTimestamp(to);
      const text = normalizeText(lines.slice(timingIndex + 1).join(' '));
      const id = timingIndex > 0 ? lines[0] : `cue-${index + 1}`;
      if (!text) {
        throw new Error(`WebVTT cue ${id} has no text`);
      }
      if (end <= start) {
        throw new Error(`WebVTT cue ${id} ends before it starts`);
      }
      if (start < previousEnd) {
        throw new Error(`WebVTT cue ${id} overlaps an earlier cue`);
      }
      previousEnd = end;
      cues.push({id, start, end, text});
    });
  if (!cues.length) {
    throw new Error('WebVTT input contains no timed cues');
  }
  return cues;
};
