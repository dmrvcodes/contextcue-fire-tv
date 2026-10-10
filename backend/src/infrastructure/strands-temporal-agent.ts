import {Agent, BedrockModel, ModelThrottledError} from '@strands-agents/sdk';
import type {ContextGenerator, Logger} from '../application/ports.ts';
import {
  createTemporalTools,
  temporalResponseContract,
  usedRequiredTemporalTool,
  type TemporalToolAudit,
} from '../agent/temporal-tools.ts';
import {UpstreamError, type UpstreamFailure} from '../domain/context.errors.ts';
import type {CandidateAnswer, ContextAction, ContextRequest} from '../domain/context.types.ts';
import {parseCandidate} from './context-prompt.ts';
import {recapStyleInstruction} from '../domain/viewer-preferences.ts';
import {minimumWordsFor, modelWordTargetFor} from '../domain/spoiler-guard.ts';

const AGENT_NAME = 'ContextCue Temporal Agent';
const MAX_AGENT_TURNS = 2;
const MAX_AGENT_OUTPUT_TOKENS = 360;
const MAX_AGENT_TOTAL_TOKENS = 3_000;

type AgentStopReason = 'endTurn' | string;

export interface TemporalAgentCompletion {
  stopReason: AgentStopReason;
  text: string;
  audit: TemporalToolAudit;
}

export interface ParsedTemporalAgentCompletion {
  candidate?: CandidateAnswer;
  rejection?: 'incomplete' | 'required_tool_not_used' | 'invalid_output';
}

/**
 * Rejecting an answer without the relevant tool call makes tool use a real
 * security property instead of a prompt-only convention.
 */
export const parseTemporalAgentCompletion = (
  request: Pick<ContextRequest, 'action'>,
  completion: TemporalAgentCompletion,
): ParsedTemporalAgentCompletion => {
  if (completion.stopReason !== 'endTurn') {
    return {rejection: 'incomplete'};
  }
  if (!usedRequiredTemporalTool(request.action, completion.audit)) {
    return {rejection: 'required_tool_not_used'};
  }
  const candidate = parseCandidate(completion.text);
  return candidate ? {candidate} : {rejection: 'invalid_output'};
};

const temporalSystemPrompt = (request: Pick<ContextRequest, 'action' | 'recapPreference' | 'cues'>) => {
  const {action} = request;
  const requiredTool = action === 'recap' ? 'get_watched_timeline' : 'get_visible_characters';
  const modelWordTarget = modelWordTargetFor(request as ContextRequest);
  const minimumWords = minimumWordsFor(request as ContextRequest);
  const detailedRecap = action === 'recap' && request.recapPreference?.recapDepth === 'detailed';
  const answerStyle =
    action === 'recap'
      ? `${recapStyleInstruction(request.recapPreference)} Lead with what is happening at the playback boundary (the tool's currentMoment), without writing a label such as "Current moment:". Add earlier watched context only as the style allows. Never retell the cues in order or list every event.`
      : 'The characters returned by the tool are the entire permitted name set. Return every one exactly once and in the tool order, using this compact format: "Name: approved description; Name: approved description." Do not omit a returned character. Never mention or refer to any other character.';
  const responseSchema = detailedRecap
    ? '{"answer":"...","confidence":"high|medium|low","groundedCueIds":["latest-cue-id","earlier-cue-id","earlier-cue-id"]}'
    : '{"answer":"...","confidence":"high|medium|low"}';
  const detailedEvidenceRule = detailedRecap
    ? 'For a detailed recap, groundedCueIds must list the latest watched cue and the two earlier watched cues that ground the answer. Use only ids returned by the tool.'
    : '';
  return `You are ${AGENT_NAME}, a spoiler-safe TV assistant.

You have no factual knowledge about this programme. The request-scoped temporal tools are the only factual source. Before answering, you MUST call ${requiredTool}. Do not call external tools, infer unseen events, make predictions, or name a character that is not returned by the tool.

${answerStyle}

After reading the tool result, return strict JSON only:
${responseSchema}

The answer must be concise, factual, and suitable for a TV card. Its answer field
must contain between ${minimumWords} and ${modelWordTarget} whitespace-separated words.
Do not repeat the viewer’s question. ${detailedEvidenceRule} The application applies an
independent deterministic Spoiler Guard after you finish.`;
};

const agentInput = (request: ContextRequest) =>
  JSON.stringify({
    task: request.action === 'recap' ? 'Catch the viewer up without spoilers.' : "Identify who is on screen.",
    ...temporalResponseContract(request),
  });

const errorChain = (error: unknown): Error[] => {
  const errors: Error[] = [];
  let current = error;
  while (current instanceof Error && !errors.includes(current)) {
    errors.push(current);
    current = 'cause' in current ? current.cause : undefined;
  }
  return errors;
};

/** Normalizes both Strands SDK errors and their wrapped AWS SDK causes. */
export const toTemporalAgentUpstreamError = (error: unknown): UpstreamError => {
  if (error instanceof ModelThrottledError) {
    return new UpstreamError('throttled', error);
  }
  const names = errorChain(error).map(item => item.name);
  const failure: UpstreamFailure = names.some(name =>
    ['ThrottlingException', 'ServiceQuotaExceededException', 'TooManyRequestsException'].includes(name),
  )
    ? 'throttled'
    : names.some(name => ['AbortError', 'TimeoutError', 'ModelTimeoutException'].includes(name))
      ? 'timeout'
      : 'unavailable';
  return new UpstreamError(failure, error);
};

/**
 * Bedrock reports regional capacity exhaustion as ServiceUnavailableException.
 * Unlike account throttling, it is transient and safe to retry once.
 */
export const isProviderCapacityError = (error: unknown) =>
  errorChain(error).some(item => item.name === 'ServiceUnavailableException');

/** Below this, a second model round-trip cannot finish inside the TV budget. */
export const MIN_RETRY_BUDGET_MS = 2_500;

/**
 * Runs one agent attempt and, only for a provider-capacity failure, one more
 * attempt with whatever remains of the same overall time budget.
 */
export const withCapacityRetry = async <T>(
  attempt: (budgetMs: number) => Promise<T>,
  {
    timeoutMs,
    now = Date.now,
    onRetry,
  }: {timeoutMs: number; now?: () => number; onRetry?: (remainingMs: number) => void},
): Promise<T> => {
  const startedAt = now();
  try {
    return await attempt(timeoutMs);
  } catch (error) {
    const remainingMs = timeoutMs - (now() - startedAt);
    if (!isProviderCapacityError(error) || remainingMs < MIN_RETRY_BUDGET_MS) {
      throw error;
    }
    onRetry?.(remainingMs);
    return attempt(remainingMs);
  }
};

export const createStrandsTemporalAgent = ({
  modelId,
  timeoutMs,
  region,
  logger,
}: {
  modelId: string;
  /** Total agent budget, kept below the Vega client's own request timeout. */
  timeoutMs: number;
  region?: string;
  logger: Logger;
}): ContextGenerator => ({
  modelId,
  async generate(request) {
    const runAttempt = async (budgetMs: number) => {
      const {tools, audit} = createTemporalTools(request);
      // Register exactly one capability per action. Besides reducing token spend,
      // this prevents an otherwise valid recap from spending its second turn on an
      // irrelevant character lookup and exhausting the response budget.
      const actionTools = request.action === 'recap' ? [tools[0]] : [tools[1]];
      // An Agent owns conversation state and cannot be invoked concurrently. Creating one
      // per attempt prevents warm Lambda containers from sharing viewer context.
      const agent = new Agent({
        name: AGENT_NAME,
        model: new BedrockModel({
          modelId,
          ...(region ? {region} : {}),
          // Two model calls are possible (tool selection then final answer). Nova Lite
          // may emit a short <thinking> block before tool-grounded JSON; 180 per call
          // leaves room for it and keeps the 360-token invocation ceiling deterministic.
          maxTokens: 180,
          temperature: 0.1,
          topP: 0.8,
          requestTimeout: budgetMs,
        }),
        tools: actionTools,
        systemPrompt: temporalSystemPrompt(request),
        toolExecutor: 'sequential',
        // The SDK's own retries do not know the TV budget; withCapacityRetry
        // performs the single bounded retry that fits inside it.
        retryStrategy: null,
        printer: false,
      });
      const result = await agent.invoke(agentInput(request), {
        cancelSignal: AbortSignal.timeout(budgetMs),
        limits: {
          turns: MAX_AGENT_TURNS,
          outputTokens: MAX_AGENT_OUTPUT_TOKENS,
          totalTokens: MAX_AGENT_TOTAL_TOKENS,
        },
      });
      return {result, audit};
    };

    let attempt;
    try {
      attempt = await withCapacityRetry(runAttempt, {
        timeoutMs,
        onRetry: remainingMs =>
          logger.warn('temporal_agent_capacity_retry', {action: request.action, remainingMs}),
      });
    } catch (error) {
      throw toTemporalAgentUpstreamError(error);
    }
    const {result, audit} = attempt;

    const completion: TemporalAgentCompletion = {
      stopReason: result.stopReason,
      text: result.toString(),
      audit,
    };
    const parsed = parseTemporalAgentCompletion(request, completion);
    const invocation = result.metrics?.latestAgentInvocation;
    const fields = {
      action: request.action,
      stopReason: result.stopReason,
      watchedTimelineReads: audit.watchedTimelineReads,
      visibleCharacterReads: audit.visibleCharacterReads,
      cycles: invocation?.cycles.length,
      inputTokens: invocation?.usage.inputTokens,
      outputTokens: invocation?.usage.outputTokens,
      totalTokens: invocation?.usage.totalTokens,
    };
    if (!parsed.candidate) {
      logger.warn('temporal_agent_answer_rejected', {...fields, rejection: parsed.rejection});
      return undefined;
    }
    logger.info('temporal_agent_answer_generated', fields);
    return parsed.candidate;
  },
});
