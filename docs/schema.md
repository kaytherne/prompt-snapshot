# Schema

A snapshot is a JSON document that encodes everything needed to reproduce an LLM call.

## Top-level shape

```
{
  "schemaVersion": "1.0",
  "timestamp": "2026-05-31T05:42:00Z",
  "model": "gpt-4o",
  "systemPrompt": "You are a helpful assistant.",
  "parameters": { "temperature": 0.7 },
  "tools": [],
  "messages": [
    { "role": "user", "content": "hello" }
  ],
  "response": null,
  "metadata": { "provider": "openai" },
  "fingerprint": "a3f1b9d8c2e7f4a6"
}
```

## Field reference

### `schemaVersion`

Currently `1.0`. Snapshots created by older versions can be migrated; future versions will document migration paths in this file.

### `timestamp`

ISO-8601. Set automatically at capture time. Excluded from `fingerprint` — two captures of the same logical call should hash the same regardless of when they happened.

### `model`

Provider model identifier as the model server expects it. `gpt-4o`, `mistral-large-latest`, `gemini-2.0-flash`, `llama3.1:8b`. Required.

### `systemPrompt`

The system instruction as a string, or `null` if absent. Adapters extract this from provider-specific locations (OpenAI: first message with role `system`; Google: `systemInstruction.parts`; Ollama: top-level `system`).

### `parameters`

Free-form object of model parameters. Adapters pick whitelisted keys per provider (e.g. `temperature`, `top_p`, `random_seed`, `seed`). Values are passed through as-is.

### `tools`

Array of tool definitions, in whatever shape the provider expects. Captured raw so a snapshot can be replayed against the same provider.

### `messages`

Conversation history excluding the system prompt. Each message has `role`, `content`, and optionally `toolCalls`, `toolCallId`, `name`. Content can be a string or an array of structured parts (for multi-modal calls).

### `response`

Optional captured response from the provider. This is what the model returned, in the provider's native shape. Useful for diffing "the same prompt produces different output today."

### `metadata`

Free-form provenance. Adapters set `provider`. You can add session ids, user ids (consider redaction), git commit, deployment env.

### `fingerprint`

16 hex chars of `sha256({ model, systemPrompt, parameters, tools, messages })`. Two snapshots with the same fingerprint should produce the same model output (modulo non-determinism inside the model).

## Why exclude timestamp and metadata from fingerprint

We want fingerprint to answer "would these calls hit the cache?", not "are these byte-identical files?". Timestamp and metadata can vary between captures of the same logical call. Including them would make fingerprints uselessly unique.
