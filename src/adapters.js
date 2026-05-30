'use strict';

const { buildSnapshot } = require('./index.js');

function fromOpenAI(request, response) {
  return buildSnapshot({
    model: request.model,
    systemPrompt: extractSystemPrompt(request.messages),
    messages: stripSystem(request.messages),
    tools: request.tools || [],
    parameters: pickParams(request, ['temperature', 'top_p', 'max_tokens', 'frequency_penalty', 'presence_penalty', 'response_format', 'seed']),
    metadata: { provider: 'openai' },
    response: response || null
  });
}

function fromMistral(request, response) {
  return buildSnapshot({
    model: request.model,
    systemPrompt: extractSystemPrompt(request.messages),
    messages: stripSystem(request.messages),
    tools: request.tools || [],
    parameters: pickParams(request, ['temperature', 'top_p', 'max_tokens', 'random_seed', 'safe_prompt']),
    metadata: { provider: 'mistral' },
    response: response || null
  });
}

function fromGoogle(request, response) {
  return buildSnapshot({
    model: request.model || 'gemini',
    systemPrompt: request.systemInstruction
      ? (typeof request.systemInstruction === 'string'
          ? request.systemInstruction
          : (request.systemInstruction.parts || []).map(p => p.text).join('\n'))
      : null,
    messages: (request.contents || []).map(c => ({
      role: c.role || 'user',
      content: (c.parts || []).map(p => p.text).filter(Boolean).join('\n')
    })),
    tools: request.tools || [],
    parameters: pickParams(request, ['generationConfig', 'safetySettings']),
    metadata: { provider: 'google' },
    response: response || null
  });
}

function fromOllama(request, response) {
  const messages = request.messages || [];
  return buildSnapshot({
    model: request.model,
    systemPrompt: extractSystemPrompt(messages) || request.system || null,
    messages: stripSystem(messages),
    tools: request.tools || [],
    parameters: pickParams(request, ['options', 'format', 'keep_alive']),
    metadata: { provider: 'ollama' },
    response: response || null
  });
}

function fromGeneric(input) {
  return buildSnapshot(input);
}

function extractSystemPrompt(messages) {
  if (!Array.isArray(messages)) return null;
  for (const m of messages) {
    if (m.role === 'system') {
      return typeof m.content === 'string' ? m.content : JSON.stringify(m.content);
    }
  }
  return null;
}

function stripSystem(messages) {
  if (!Array.isArray(messages)) return [];
  return messages.filter(m => m.role !== 'system');
}

function pickParams(obj, keys) {
  const out = {};
  for (const k of keys) {
    if (obj[k] !== undefined) out[k] = obj[k];
  }
  return out;
}

module.exports = {
  fromOpenAI,
  fromMistral,
  fromGoogle,
  fromOllama,
  fromGeneric
};
