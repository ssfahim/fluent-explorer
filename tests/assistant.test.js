// node --test tests/assistant.test.js
const test = require('node:test');
const assert = require('node:assert');
const { parse, load } = require('../app/assistant');

test('no file, or one that names no program: no button', () => {
  assert.strictEqual(load('/no/such/file.json'), null);
  for (const t of ['', 'nope', 'null', '[]', '{}', '{"command":"/bin/x"}', '{"command":[]}', '{"command":[1]}', '{"command":["x"]}', '{"command":["../x"]}', '{"command":["/bin/a\\u0000b"]}'])
    assert.strictEqual(parse(t), null, t);
});
test('a full path, its arguments, and a short name', () => {
  assert.deepStrictEqual(parse('{"name":" Helper ","command":["/bin/x","-a"]}'), { name: 'Helper', command: ['/bin/x', '-a'] });
  assert.strictEqual(parse('{"command":["/bin/x"]}').name, 'Assistant');
  assert.strictEqual(parse(JSON.stringify({ name: 'n'.repeat(99), command: ['/bin/x'] })).name.length, 24);
});
