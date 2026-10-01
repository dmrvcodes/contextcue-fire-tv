export const normalize = value => String(value ?? '').toLocaleLowerCase();

export const containsFutureEntity = (answer, futureOnlyEntities = []) =>
  futureOnlyEntities.some(entity => normalize(answer).includes(normalize(entity)));

const describe = (name, characters = {}) =>
  characters[name] ? `${name} is ${characters[name]}.` : `${name} is on screen.`;

export const safeFallback = ({action, cues, characters}) => {
  const latest = cues.at(-1);
  if (!latest?.text) return 'The story is just beginning. Keep watching to learn more.';
  if (action === 'recap') return latest.recap ?? cues.slice(-3).map(cue => cue.text).join(' ');
  if (action === 'simplify') return `In simple terms: ${latest.simple ?? latest.text}`;
  const onScreen = latest.entities ?? [];
  if (onScreen.length) return onScreen.map(name => describe(name, characters)).join(' ');
  return 'No characters have appeared on screen yet.';
};

// A "who" answer must name someone on screen in the latest cue and nobody else.
const isOffScreenWhoAnswer = (answer, request) => {
  if (request.action !== 'who') return false;
  const onScreen = request.cues.at(-1)?.entities ?? [];
  const mentions = name => normalize(answer).includes(normalize(name));
  const known = new Set([...Object.keys(request.characters ?? {}), ...request.cues.flatMap(cue => cue.entities ?? [])]);
  return (
    !onScreen.some(mentions) ||
    [...known].some(name => !onScreen.includes(name) && mentions(name))
  );
};

// Longer answers do not fit the TV card; the reviewed fallback always does.
const MAX_WORDS = {recap: 30, who: 28, simplify: 25};

// Models sometimes echo the button label ("Who's that?") before answering.
const stripEchoedQuestion = answer =>
  answer
    .replace(/^["'“]?(who'?s that|who is this|catch me up|explain simply)\??["'”]?[\s:.-]*/i, '')
    .replace(/[<>]/g, '')
    .trim();
const isTooLong = (answer, action) =>
  answer.split(/\s+/).filter(Boolean).length > (MAX_WORDS[action] ?? 40);

export const enforceSpoilerBoundary = (candidate, request) => {
  const answer = stripEchoedQuestion(String(candidate?.answer ?? '').trim());
  if (
    !answer ||
    isTooLong(answer, request.action) ||
    containsFutureEntity(answer, request.futureOnlyEntities) ||
    isOffScreenWhoAnswer(answer, request)
  ) {
    return {
      answer: safeFallback(request),
      confidence: 'fallback',
      spoilerSafe: true,
    };
  }
  return {
    answer,
    confidence: candidate.confidence ?? 'medium',
    spoilerSafe: true,
  };
};
