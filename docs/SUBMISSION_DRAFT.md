# Devpost submission draft

## Project name

ContextCue

## Tagline

Understand what you're watching — without spoilers.

## What it does

ContextCue is a timeline-aware Fire TV companion for moments when a viewer loses
the plot. With the remote, the viewer presses Catch me up or Who's that?.
It works for on-demand video and for live TV. ContextCue pauses
at the exact playback position, sends only the already-seen context to Amazon
Bedrock, and displays a concise answer designed for the TV screen.

Unlike a generic chatbot, ContextCue enforces a strict spoiler boundary. Future
cues never enter the AI request, and a deterministic second guard rejects any
answer that mentions a character introduced later. Every card shows a
Watched / Upcoming bar so the viewer can see that only context available
through the current moment was used.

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

Build the story around the real pain — “I got interrupted. What happened?” —
and record the app full-screen. Show the emulator with its remote only once,
briefly, as proof of remote control.

- 0:00–0:12 — Problem: a viewer looks away, comes back lost, and searching risks spoilers.
- 0:12–0:25 — Full-screen playback; the viewer gets distracted.
- 0:25–0:50 — Pause → **Catch me up** → two-line recap.
- 0:50–1:05 — Zoom on the Watched / Upcoming bar: “only context through 0:52 was used”.
- 1:05–1:25 — **Who's that?** right after the three animals appear; press rewind
  on the remote and ask again — they are no longer named.
- 1:25–1:40 — Resume; mention that live TV works the same way (“what has aired so far”).
- 1:40–1:50 — Short proof clip: the emulator remote driving the same flow.
- 1:50–2:15 — Architecture + Menu developer proof (Bedrock, Nova Lite, eligible scenes).
- 2:15–2:35 — Spoiler Guard: a model answer naming a future character is replaced.
- 2:35–2:50 — Offline: the same card still works without the network.
- 2:50–2:58 — Closing line and track badges.

## Required links — fill before submission

- Private GitHub repository: https://github.com/dmrvcodes/contextcue-fire-tv
- Public YouTube/Vimeo video: TODO
- Open-source contribution URL (only if entering): TODO
- GitHub username: dmrvcodes
