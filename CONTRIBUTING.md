# Contributing

Thanks for taking the time. This project is small on purpose, so most contributions are easy to get merged.

## Setup

```
git clone <fork-url>
cd prompt-snapshot
npm install   # there are zero deps, this is fast
npm test
```

You should see something like `23 passed, 0 failed`.

## What kinds of changes are welcome

- New provider adapters (Bedrock, Cohere, vLLM, LM Studio, Together, Replicate, ...)
- Bug fixes with a regression test
- Documentation improvements (typos, clearer examples, more comparison entries)
- Performance improvements with a benchmark
- New output formats for the CLI

## What kinds of changes are unlikely to land

- New top-level dependencies (the library is intentionally dep-free)
- Changes that break the snapshot schema without a migration path
- "Refactors" that move code around without changing behavior
- Speculative features without a real use case

## Pull request guidelines

- One topic per PR. If you have two ideas, send two PRs.
- Add a test for any new behavior. Run `npm test` and confirm green.
- Update README if the public API changes.
- Keep messages and comments low-noise.

## Adapters

Adapter pattern for adding a new provider:

```js
// src/adapters.js
function fromYourProvider(request, response) {
  return buildSnapshot({
    model: request.model,
    systemPrompt: extractSystemFromRequest(request),
    messages: normalizeMessages(request),
    tools: request.tools || [],
    parameters: pickParams(request, [...]),
    metadata: { provider: 'your-provider' },
    response: response || null
  });
}
```

Then add tests covering:
- system prompt extraction
- message normalization
- parameter passthrough

## Code of conduct

Be kind. Disagreement is fine; condescension is not. See `CODE_OF_CONDUCT.md`.
