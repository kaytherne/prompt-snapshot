# Roadmap

The library aims to stay small. The roadmap is short on purpose.

## v0.6 — More adapters

- [ ] AWS Bedrock (`fromBedrock`)
- [ ] Cohere (`fromCohere`)
- [ ] Together (`fromTogether`)
- [ ] LM Studio (`fromLMStudio`)
- [ ] vLLM OpenAI-compatible endpoint helpers

`good first issue`: pick any one of the above and follow the pattern in `src/adapters.js`.

## v0.7 — Streaming capture

The current `response` field is the post-completion message. To capture streaming behavior we need a `frames` field that records the chunks in arrival order.

`good first issue`: write a converter that flattens a streamed response into a final message and records frame timestamps.

## v0.8 — Diff renderer

`diffSnapshots` returns a structured object. We want a renderer that turns that into:

- A markdown diff for PR comments
- An HTML side-by-side report
- A unified diff for `git diff` style output

`good first issue`: pick one renderer; the API is `function render(diff): string`.

## v0.9 — Redaction hooks

Real prompts contain user PII. We want a configurable redactor that runs over a snapshot before serialization, replacing matched substrings with stable tokens (so fingerprints remain consistent).

## v1.0 — Stable schema

The `schemaVersion` will become a real version with documented migrations. After v1.0, breaking schema changes require a migrator.

## Won't do

- Cloud sync (this is local-first by design)
- A web UI (snapshots are JSON; existing JSON viewers work fine)
- Tracing integration (use OpenTelemetry on top, not in)
- Custom binary format (JSON is the point)
