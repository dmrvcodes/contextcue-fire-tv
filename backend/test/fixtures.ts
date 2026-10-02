import type {LogFields} from '../src/application/ports.ts';
import type {ContextRequest} from '../src/domain/context.types.ts';
import {createJsonLogger} from '../src/infrastructure/json-logger.ts';

/** A request at 0:54 of the demo: Bunny is on screen, the three animals are still unseen. */
export const bunnyRequest = (overrides: Partial<ContextRequest> = {}): ContextRequest => ({
  action: 'recap',
  boundary: 54,
  cues: [
    {
      start: 5,
      end: 16.5,
      text: 'Bunny wakes up and climbs out of his burrow.',
      recap: 'Bunny just woke up. Nothing important has happened yet.',
      entities: ['Bunny'],
    },
  ],
  characters: {Bunny: 'a big, gentle rabbit'},
  futureOnlyEntities: ['Frank', 'Rinky', 'Gimera'],
  ...overrides,
});

/** A logger that records every line it writes. */
export const recordingLogger = () => {
  const lines: LogFields[] = [];
  const logger = createJsonLogger({}, line => lines.push(JSON.parse(line)));
  return {logger, lines};
};
