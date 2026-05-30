'use strict';

const { fromOpenAI, fromMistral, fromGoogle, fromOllama } = require('../src/adapters.js');

const openaiReq = {
  model: 'gpt-4o',
  messages: [
    { role: 'system', content: 'You translate to French.' },
    { role: 'user', content: 'Hello, how are you?' }
  ],
  temperature: 0
};

const mistralReq = {
  model: 'mistral-large-latest',
  messages: [
    { role: 'system', content: 'You translate to French.' },
    { role: 'user', content: 'Hello, how are you?' }
  ],
  temperature: 0,
  random_seed: 42
};

const googleReq = {
  model: 'gemini-2.0-flash',
  systemInstruction: { parts: [{ text: 'You translate to French.' }] },
  contents: [
    { role: 'user', parts: [{ text: 'Hello, how are you?' }] }
  ]
};

const ollamaReq = {
  model: 'llama3.1:8b',
  system: 'You translate to French.',
  messages: [
    { role: 'user', content: 'Hello, how are you?' }
  ]
};

console.log('openai  : ' + fromOpenAI(openaiReq).fingerprint);
console.log('mistral : ' + fromMistral(mistralReq).fingerprint);
console.log('google  : ' + fromGoogle(googleReq).fingerprint);
console.log('ollama  : ' + fromOllama(ollamaReq).fingerprint);
console.log('\nAll four record the same conceptual prompt across providers.');
