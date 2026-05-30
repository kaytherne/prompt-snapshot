'use strict';

const crypto = require('crypto');

const SCHEMA_VERSION = '1.0';

function hashContent(input) {
  const json = typeof input === 'string' ? input : JSON.stringify(input);
  return crypto.createHash('sha256').update(json).digest('hex').slice(0, 16);
}

function buildSnapshot(input) {
  const {
    model,
    systemPrompt,
    messages,
    tools,
    parameters,
    metadata,
    response,
    timestamp
  } = input;

  if (!model || typeof model !== 'string') {
    throw new Error('snapshot requires `model` (string)');
  }
  if (!Array.isArray(messages)) {
    throw new Error('snapshot requires `messages` (array)');
  }

  const snap = {
    schemaVersion: SCHEMA_VERSION,
    timestamp: timestamp || new Date().toISOString(),
    model,
    systemPrompt: systemPrompt || null,
    parameters: parameters || {},
    tools: tools || [],
    messages: messages.map(m => normalizeMessage(m)),
    response: response || null,
    metadata: metadata || {}
  };

  snap.fingerprint = computeFingerprint(snap);
  return snap;
}

function normalizeMessage(m) {
  if (!m || typeof m !== 'object') {
    throw new Error('message must be an object');
  }
  const role = m.role;
  if (!role || typeof role !== 'string') {
    throw new Error('message requires `role`');
  }
  const out = { role };
  if (typeof m.content === 'string') {
    out.content = m.content;
  } else if (Array.isArray(m.content)) {
    out.content = m.content.map(part => normalizePart(part));
  } else if (m.content === null || m.content === undefined) {
    out.content = '';
  } else {
    throw new Error('message.content must be string, array, or null');
  }
  if (m.toolCalls) out.toolCalls = m.toolCalls;
  if (m.toolCallId) out.toolCallId = m.toolCallId;
  if (m.name) out.name = m.name;
  return out;
}

function normalizePart(part) {
  if (typeof part === 'string') {
    return { type: 'text', text: part };
  }
  if (!part || typeof part !== 'object') {
    throw new Error('content part must be object or string');
  }
  return part;
}

function computeFingerprint(snap) {
  const stable = {
    model: snap.model,
    systemPrompt: snap.systemPrompt,
    parameters: snap.parameters,
    tools: snap.tools,
    messages: snap.messages
  };
  return hashContent(stable);
}

function diffSnapshots(a, b) {
  const diff = { equal: true, changes: [] };

  const fields = ['model', 'systemPrompt'];
  for (const f of fields) {
    if (a[f] !== b[f]) {
      diff.equal = false;
      diff.changes.push({ field: f, before: a[f], after: b[f] });
    }
  }

  if (hashContent(a.parameters) !== hashContent(b.parameters)) {
    diff.equal = false;
    diff.changes.push({ field: 'parameters', before: a.parameters, after: b.parameters });
  }

  if (hashContent(a.tools) !== hashContent(b.tools)) {
    diff.equal = false;
    diff.changes.push({
      field: 'tools',
      beforeCount: a.tools.length,
      afterCount: b.tools.length
    });
  }

  if (a.messages.length !== b.messages.length) {
    diff.equal = false;
    diff.changes.push({
      field: 'messages.length',
      before: a.messages.length,
      after: b.messages.length
    });
  } else {
    for (let i = 0; i < a.messages.length; i++) {
      if (hashContent(a.messages[i]) !== hashContent(b.messages[i])) {
        diff.equal = false;
        diff.changes.push({
          field: 'messages[' + i + ']',
          before: a.messages[i],
          after: b.messages[i]
        });
      }
    }
  }

  return diff;
}

function serialize(snap, format = 'json') {
  if (format === 'json') {
    return JSON.stringify(snap, null, 2);
  }
  if (format === 'jsonl') {
    return JSON.stringify(snap);
  }
  if (format === 'yaml') {
    return toYaml(snap);
  }
  throw new Error('unknown format: ' + format);
}

function toYaml(obj, indent = 0) {
  const pad = '  '.repeat(indent);
  if (obj === null) return 'null';
  if (typeof obj === 'string') {
    if (obj.includes('\n') || obj.includes(': ')) {
      return '|\n' + obj.split('\n').map(l => pad + '  ' + l).join('\n');
    }
    return JSON.stringify(obj);
  }
  if (typeof obj === 'number' || typeof obj === 'boolean') {
    return String(obj);
  }
  if (Array.isArray(obj)) {
    if (obj.length === 0) return '[]';
    return obj
      .map(item => '\n' + pad + '- ' + toYaml(item, indent + 1).trimStart())
      .join('');
  }
  if (typeof obj === 'object') {
    const keys = Object.keys(obj);
    if (keys.length === 0) return '{}';
    return keys
      .map(k => '\n' + pad + k + ': ' + toYaml(obj[k], indent + 1))
      .join('');
  }
  return String(obj);
}

function deserialize(text, format = 'json') {
  if (format === 'json' || format === 'jsonl') {
    return JSON.parse(text);
  }
  throw new Error('format not supported for deserialize: ' + format);
}

function migrate(snap) {
  if (!snap.schemaVersion) {
    snap.schemaVersion = SCHEMA_VERSION;
  }
  if (snap.schemaVersion !== SCHEMA_VERSION) {
    throw new Error(
      'snapshot version ' + snap.schemaVersion + ' does not match library version ' + SCHEMA_VERSION
    );
  }
  return snap;
}

module.exports = {
  SCHEMA_VERSION,
  buildSnapshot,
  diffSnapshots,
  serialize,
  deserialize,
  migrate,
  hashContent
};
