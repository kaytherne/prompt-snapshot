'use strict';

const { buildSnapshot, diffSnapshots, serialize } = require('../src/index.js');
const { fromOpenAI, fromMistral } = require('../src/adapters.js');

const v1 = {
  model: 'gpt-4o',
  messages: [
    { role: 'system', content: 'You are a senior backend engineer.' },
    { role: 'user', content: 'Should I use REST or GraphQL for an internal admin tool?' }
  ],
  temperature: 0.3,
  tools: []
};

const v2 = {
  model: 'gpt-4o',
  messages: [
    { role: 'system', content: 'You are a senior backend engineer. Always justify trade-offs explicitly.' },
    { role: 'user', content: 'Should I use REST or GraphQL for an internal admin tool?' }
  ],
  temperature: 0.3,
  tools: []
};

const snapV1 = fromOpenAI(v1);
const snapV2 = fromOpenAI(v2);

console.log('v1 fingerprint: ' + snapV1.fingerprint);
console.log('v2 fingerprint: ' + snapV2.fingerprint);

const diff = diffSnapshots(snapV1, snapV2);
if (diff.equal) {
  console.log('No changes detected.');
} else {
  console.log('\nChanged fields:');
  for (const c of diff.changes) {
    console.log('  - ' + c.field);
  }
}

console.log('\nSnapshot v2:');
console.log(serialize(snapV2, 'yaml'));
