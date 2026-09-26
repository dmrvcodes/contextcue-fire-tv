# Devpost submission draft

## Project name

ContextCue

## Tagline

Understand what you're watching — without spoilers.

## What it does

ContextCue is a timeline-aware Fire TV companion for moments when a viewer loses
the plot. With the remote, the viewer can ask what they missed, identify an
already introduced character, or simplify a complex moment. ContextCue pauses
at the exact playback position, sends only the already-seen context to Amazon
Bedrock, and displays a concise answer designed for the TV screen.

Unlike a generic chatbot, ContextCue enforces a strict spoiler boundary. Future
cues never enter the AI request, and a deterministic second guard rejects any
answer that mentions a character introduced later.

## How it works

The Vega OS app uses the Amazon W3C Media Player for video playback and
`currentTime`. React Native TV focus and Pressable controls provide a remote-first
interaction. The current boundary and eligible timeline cues are posted to an
Amazon API Gateway endpoint. AWS Lambda validates and truncates the input,
invokes Amazon Nova Lite through Amazon Bedrock, parses structured JSON, applies
the Spoiler Guard, and returns a compact TV response. If the network or model is
unavailable, the app uses a deterministic local fallback.

## Who it helps

- viewers returning after an interruption;
- language learners and viewers reading simplified English;
- families explaining a scene without revealing what happens next;
- older adults and people who benefit from reduced cognitive load.

## Built during the hackathon

The Vega application, W3C player integration, remote-first UI, timeline engine,
Spoiler Guard, Bedrock backend, AWS infrastructure, tests and documentation were
built during the hackathon window.

## Track entries

- Primary: Fire TV
- Mini challenge: AWS Builder
- Optional mini challenge: Open Source, if the repository/contribution satisfies
  the final hackathon rules and is published during the event window.

## Technology

React Native 0.83 for Vega OS, Vega SDK 0.24, W3C Media Player, Amazon API
Gateway, AWS Lambda, Amazon Bedrock (Amazon Nova Lite), AWS SAM, TypeScript.

## Demo video outline (under 3:00)

- 0:00–0:12 — Problem: interruptions and spoiler-filled searches.
- 0:12–0:30 — Start ContextCue on Vega Virtual Device and play the story.
- 0:30–0:55 — Ask “What did I miss?” at a visible timestamp.
- 0:55–1:20 — Cross a character-introduction boundary and ask “Who is this?”.
- 1:20–1:42 — Use “Simplify” and show remote-first focus.
- 1:42–2:08 — Architecture: Vega → API Gateway → Lambda → Bedrock → guard.
- 2:08–2:30 — Deliberate future-entity leak rejected by automated test.
- 2:30–2:47 — Accessibility/impact and local fallback.
- 2:47–2:58 — Closing line and track badges.

## Required links — fill before submission

- Private GitHub repository: https://github.com/yurii-bli/contextcue-fire-tv
- Public YouTube/Vimeo video: TODO
- Open-source contribution URL (only if entering): TODO
- GitHub username: TODO
