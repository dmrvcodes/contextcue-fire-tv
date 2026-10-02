export const CONTEXT_ACTIONS = ['recap', 'who'] as const;
export type ContextAction = (typeof CONTEXT_ACTIONS)[number];

export interface TimelineCue {
  start: number;
  end: number;
  text: string;
  /** Reviewed two-line catch-up summary that is valid at this cue. */
  recap?: string;
  /** Characters on screen in this cue. */
  entities: string[];
}

/** A validated request. Every cue starts at or before `boundary`. */
export interface ContextRequest {
  action: ContextAction;
  /** Playback position in seconds: nothing after it may reach the answer. */
  boundary: number;
  cues: TimelineCue[];
  /** Catalog notes, only for characters that already appear in `cues`. */
  characters: Record<string, string>;
  /** Characters that only appear after the boundary; answers may never name them. */
  futureOnlyEntities: string[];
}

export const CONFIDENCE_LEVELS = ['high', 'medium', 'low'] as const;
export type Confidence = (typeof CONFIDENCE_LEVELS)[number];

/** What the model proposed, before the Spoiler Guard has checked it. */
export interface CandidateAnswer {
  answer: string;
  confidence?: Confidence;
}

export type GuardRejection =
  | 'no_answer'
  | 'too_long'
  | 'future_entity'
  | 'off_screen_character';

/** An answer that is safe to show at the request's boundary. */
export interface ContextCue {
  answer: string;
  confidence: Confidence | 'fallback';
  spoilerSafe: true;
  /** Set when the guard replaced the model's answer with the reviewed one. */
  rejectedBecause?: GuardRejection;
}
