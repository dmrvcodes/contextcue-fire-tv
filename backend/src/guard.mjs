export const normalize = value => String(value ?? '').toLocaleLowerCase();

export const containsFutureEntity = (answer, futureOnlyEntities = []) =>
  futureOnlyEntities.some(entity => normalize(answer).includes(normalize(entity)));

export const safeFallback = ({action, cues}) => {
  const latest = cues.at(-1)?.text;
  const onScreen = cues.at(-1)?.entities ?? [];
  if (!latest) return 'The story is just beginning. Keep watching to learn more.';
  if (action === 'recap') return cues.slice(-3).map(cue => cue.text).join(' ');
  if (action === 'simplify') return `In simple terms: ${latest}`;
  if (onScreen.length) return `On screen now: ${onScreen.join(', ')}.`;
  return 'I can only identify characters already introduced before this moment.';
};

export const enforceSpoilerBoundary = (candidate, request) => {
  const answer = String(candidate?.answer ?? '').trim();
  if (!answer || containsFutureEntity(answer, request.futureOnlyEntities)) {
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
