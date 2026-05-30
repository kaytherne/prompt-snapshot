'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const os = require('os');

const {
  buildSnapshot,
  diffSnapshots,
  serialize,
  deserialize,
  migrate,
  hashContent,
  SCHEMA_VERSION
} = require('../src/index.js');
const { SnapshotStore } = require('../src/store.js');
const adapters = require('../src/adapters.js');

let pass = 0;
let fail = 0;

function t(name, fn) {
  try {
    fn();
    console.log('ok   ' + name);
    pass++;
  } catch (e) {
    console.log('FAIL ' + name);
    console.log('     ' + (e.stack || e.message));
    fail++;
  }
}

const sample = {
  model: 'gpt-4o',
  systemPrompt: 'You are a helpful assistant.',
  messages: [
    { role: 'user', content: 'hello' },
    { role: 'assistant', content: 'hi there' }
  ],
  parameters: { temperature: 0.7 },
  tools: [],
  metadata: {}
};

t('buildSnapshot rejects missing model', () => {
  let threw = false;
  try { buildSnapshot({ messages: [] }); } catch { threw = true; }
  assert(threw);
});

t('buildSnapshot rejects non-array messages', () => {
  let threw = false;
  try { buildSnapshot({ model: 'x', messages: 'not array' }); } catch { threw = true; }
  assert(threw);
});

t('buildSnapshot creates valid snap', () => {
  const snap = buildSnapshot(sample);
  assert.strictEqual(snap.schemaVersion, SCHEMA_VERSION);
  assert.strictEqual(snap.model, 'gpt-4o');
  assert.strictEqual(snap.systemPrompt, 'You are a helpful assistant.');
  assert.strictEqual(snap.messages.length, 2);
  assert(snap.fingerprint && snap.fingerprint.length === 16);
});

t('fingerprint is stable for same input', () => {
  const a = buildSnapshot(sample);
  const b = buildSnapshot(sample);
  assert.strictEqual(a.fingerprint, b.fingerprint);
});

t('fingerprint changes when system prompt changes', () => {
  const a = buildSnapshot(sample);
  const b = buildSnapshot({ ...sample, systemPrompt: 'You are mean.' });
  assert.notStrictEqual(a.fingerprint, b.fingerprint);
});

t('fingerprint ignores timestamp and metadata', () => {
  const a = buildSnapshot({ ...sample, timestamp: '2020-01-01T00:00:00Z' });
  const b = buildSnapshot({ ...sample, timestamp: '2026-01-01T00:00:00Z' });
  assert.strictEqual(a.fingerprint, b.fingerprint);
});

t('messages with array content normalize to parts', () => {
  const snap = buildSnapshot({
    model: 'm',
    messages: [{ role: 'user', content: [{ type: 'text', text: 'hi' }, 'plain string'] }]
  });
  assert.strictEqual(snap.messages[0].content[1].type, 'text');
  assert.strictEqual(snap.messages[0].content[1].text, 'plain string');
});

t('diffSnapshots reports equal', () => {
  const a = buildSnapshot(sample);
  const b = buildSnapshot(sample);
  const d = diffSnapshots(a, b);
  assert(d.equal);
  assert.strictEqual(d.changes.length, 0);
});

t('diffSnapshots reports system prompt change', () => {
  const a = buildSnapshot(sample);
  const b = buildSnapshot({ ...sample, systemPrompt: 'different' });
  const d = diffSnapshots(a, b);
  assert(!d.equal);
  assert(d.changes.some(c => c.field === 'systemPrompt'));
});

t('diffSnapshots reports parameter change', () => {
  const a = buildSnapshot(sample);
  const b = buildSnapshot({ ...sample, parameters: { temperature: 0.9 } });
  const d = diffSnapshots(a, b);
  assert(!d.equal);
  assert(d.changes.some(c => c.field === 'parameters'));
});

t('diffSnapshots reports message count change', () => {
  const a = buildSnapshot(sample);
  const b = buildSnapshot({
    ...sample,
    messages: [...sample.messages, { role: 'user', content: 'and another' }]
  });
  const d = diffSnapshots(a, b);
  assert(!d.equal);
  assert(d.changes.some(c => c.field === 'messages.length'));
});

t('serialize/deserialize round-trips', () => {
  const a = buildSnapshot(sample);
  const text = serialize(a, 'json');
  const b = migrate(deserialize(text, 'json'));
  assert.strictEqual(a.fingerprint, b.fingerprint);
});

t('serialize jsonl is single line', () => {
  const a = buildSnapshot(sample);
  const text = serialize(a, 'jsonl');
  assert(!text.includes('\n'));
});

t('serialize yaml produces non-empty string', () => {
  const a = buildSnapshot(sample);
  const text = serialize(a, 'yaml');
  assert(text.length > 0);
  assert(text.includes('model'));
});

t('migrate accepts current version', () => {
  const a = buildSnapshot(sample);
  const m = migrate(JSON.parse(JSON.stringify(a)));
  assert.strictEqual(m.schemaVersion, SCHEMA_VERSION);
});

t('migrate rejects unknown version', () => {
  let threw = false;
  try { migrate({ schemaVersion: '99.0', model: 'x', messages: [] }); } catch { threw = true; }
  assert(threw);
});

t('hashContent is deterministic', () => {
  assert.strictEqual(hashContent({ a: 1 }), hashContent({ a: 1 }));
});

t('OpenAI adapter extracts system from messages array', () => {
  const snap = adapters.fromOpenAI({
    model: 'gpt-4o',
    messages: [
      { role: 'system', content: 'sys' },
      { role: 'user', content: 'hello' }
    ],
    temperature: 0.5
  });
  assert.strictEqual(snap.systemPrompt, 'sys');
  assert.strictEqual(snap.messages.length, 1);
  assert.strictEqual(snap.parameters.temperature, 0.5);
  assert.strictEqual(snap.metadata.provider, 'openai');
});

t('Mistral adapter handles random_seed parameter', () => {
  const snap = adapters.fromMistral({
    model: 'mistral-large-latest',
    messages: [{ role: 'user', content: 'hi' }],
    random_seed: 42
  });
  assert.strictEqual(snap.parameters.random_seed, 42);
  assert.strictEqual(snap.metadata.provider, 'mistral');
});

t('Google adapter normalizes contents to messages', () => {
  const snap = adapters.fromGoogle({
    model: 'gemini-2.0-flash',
    contents: [
      { role: 'user', parts: [{ text: 'hello' }] }
    ],
    systemInstruction: { parts: [{ text: 'be helpful' }] }
  });
  assert.strictEqual(snap.systemPrompt, 'be helpful');
  assert.strictEqual(snap.messages[0].content, 'hello');
  assert.strictEqual(snap.metadata.provider, 'google');
});

t('Ollama adapter falls back to system field', () => {
  const snap = adapters.fromOllama({
    model: 'llama3.1',
    system: 'be terse',
    messages: [{ role: 'user', content: 'hi' }]
  });
  assert.strictEqual(snap.systemPrompt, 'be terse');
  assert.strictEqual(snap.metadata.provider, 'ollama');
});

t('SnapshotStore round-trips', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'snapshot-test-'));
  const store = new SnapshotStore(dir);
  const a = buildSnapshot(sample);
  store.save(a, 'first');
  assert(store.exists('first'));
  const b = store.load('first');
  assert.strictEqual(a.fingerprint, b.fingerprint);
  assert(store.list().includes('first'));
  assert(store.delete('first'));
  fs.rmSync(dir, { recursive: true, force: true });
});

t('SnapshotStore creates dir if missing', () => {
  const dir = path.join(os.tmpdir(), 'snapshot-store-' + Date.now());
  const store = new SnapshotStore(dir);
  assert(fs.existsSync(dir));
  fs.rmSync(dir, { recursive: true, force: true });
});

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail > 0 ? 1 : 0);
