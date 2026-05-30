# prompt-snapshot

[![npm version](https://img.shields.io/badge/npm-0.5.0-cb3837)](https://www.npmjs.com/package/prompt-snapshot)
[![license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![tests](https://img.shields.io/badge/tests-23%20passing-brightgreen)](test/run.js)
[![node](https://img.shields.io/badge/node-%3E%3D18-339933)](package.json)

> Capture, diff, and replay LLM conversation context. Make "works on my machine" go away for prompt engineering.

If you have ever stared at a flaky LLM output and wondered *what changed since yesterday* — different system prompt, a tool removed, a temperature bump, a model swap — this library captures the full state of a request so you can replay it byte-for-byte and bisect it like code.

## Why

Prompts are code, but most teams treat them like console.log. When something regresses you have:

- The output (in a log)
- A vague memory of the system prompt
- No record of which tools were attached
- No record of temperature, top_p, seed, response_format
- No version of the model identifier

`prompt-snapshot` gives you a single JSON document that contains *everything* needed to reproduce the call. Diff two snapshots, store them in git, attach them to bug reports, replay them in evals.

## Comparison

| Feature                | prompt-snapshot | Plain logging | LangSmith | Helicone |
|------------------------|-----------------|---------------|-----------|----------|
| Local-first            | yes             | yes           | no        | no       |
| Reproducible replay    | yes             | partial       | yes       | partial  |
| No-account, no-cloud   | yes             | yes           | no        | no       |
| Cross-provider         | yes             | yes           | partial   | partial  |
| Snapshot diff          | yes             | no            | partial   | no       |
| Dependency-free        | yes             | yes           | no        | no       |

## Install

```
npm install prompt-snapshot
```

Or use the CLI without installing:

```
npx prompt-snapshot capture request.json -o snap.json
```

## Quick Start

```js
const { buildSnapshot, diffSnapshots } = require('prompt-snapshot');
const { fromOpenAI } = require('prompt-snapshot/src/adapters');

const request = {
  model: 'gpt-4o',
  messages: [
    { role: 'system', content: 'You are a friendly travel agent.' },
    { role: 'user', content: 'Cheapest weekend in Lisbon?' }
  ],
  temperature: 0.7,
  tools: []
};

const snap = fromOpenAI(request);
console.log(snap.fingerprint);
```

The `fingerprint` is a 16-character hash of every input that affects the model's output. Same fingerprint, same replay.

## Cross-provider

Adapters normalize provider-specific shapes into a single schema:

```js
const { fromOpenAI, fromMistral, fromGoogle, fromOllama } = require('prompt-snapshot/src/adapters');

const a = fromOpenAI(openaiRequest);
const b = fromMistral(mistralRequest);
const c = fromGoogle(geminiRequest);
const d = fromOllama(ollamaRequest);

// All four are the same shape and can be diffed against each other.
```

## Diff

```js
const { diffSnapshots } = require('prompt-snapshot');

const result = diffSnapshots(yesterday, today);
if (!result.equal) {
  for (const change of result.changes) {
    console.log(change.field);
  }
}
```

## CLI

```
prompt-snapshot capture request.json -o snap.json --provider openai
prompt-snapshot diff before.json after.json
prompt-snapshot show snap.json --format yaml
prompt-snapshot list --dir ./snapshots
```

## Use Cases

- **Reproducing flaky outputs**: snapshot before and after the bug, diff them
- **Eval harnesses**: store golden snapshots in git, replay against new models
- **Bug reports**: attach a snapshot instead of paragraphs of "I asked it to..."
- **Prompt review**: code review the diff between snapshots in a PR
- **A/B testing**: snapshot variant A and variant B, compare deterministically

## Schema

A snapshot is a JSON document with these fields:

| Field          | Description |
|----------------|-------------|
| schemaVersion  | Snapshot format version |
| timestamp      | ISO timestamp of capture |
| model          | Model identifier (e.g. `gpt-4o`) |
| systemPrompt   | System prompt string or null |
| parameters     | Model parameters (temperature, top_p, ...) |
| tools          | Tool definitions attached to the call |
| messages       | Conversation history (without system) |
| response       | Optional captured response |
| metadata       | Free-form provenance |
| fingerprint    | 16-character hash of input-affecting fields |

## Roadmap

- [ ] Adapter for AWS Bedrock
- [ ] Streaming response capture
- [ ] PII redaction hooks
- [ ] Diff renderer (HTML report)
- [ ] Replay against same model with current SDK

See `ROADMAP.md` for full plan and grab issues marked `good first issue`.

## Contributing

Contributions welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). The library is dependency-free and the test suite runs in <100ms — making changes is fast.

## License

MIT — see [LICENSE](LICENSE).
