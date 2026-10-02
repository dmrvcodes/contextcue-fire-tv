import type {LogFields, Logger} from '../application/ports.ts';

type Level = 'info' | 'warn' | 'error';

/** One JSON object per line, so CloudWatch Logs Insights can filter on any field. */
export const createJsonLogger = (
  base: LogFields = {},
  write: (line: string) => void = line => console.log(line),
): Logger => {
  const emit = (level: Level) => (event: string, fields: LogFields = {}) =>
    write(JSON.stringify({level, event, time: new Date().toISOString(), ...base, ...fields}));
  return {
    info: emit('info'),
    warn: emit('warn'),
    error: emit('error'),
    child: fields => createJsonLogger({...base, ...fields}, write),
  };
};
