import assert from 'node:assert/strict';
import test from 'node:test';
import {readEvents, responseError} from '../static/transport.js';

test('NDJSON accepts chunk boundaries, unicode, blanks and final line without newline', async () => {
  const bytes = new TextEncoder().encode('\n{"type":"decision","value":"é"}\n{"type":"done"}');
  const response = new Response(new ReadableStream({start(controller) {
    for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
    controller.close();
  }}));
  const events = [];
  await readEvents(response, event => events.push(event));
  assert.deepEqual(events, [{type:'decision', value:'é'}, {type:'done'}]);
});

test('rejection is terminal; empty or truncated output is not success', async () => {
  await readEvents(new Response('{"type":"rejected"}'), () => {});
  for (const text of ['', '{"type":"decision"}\n']) {
    await assert.rejects(readEvents(new Response(text), () => {}), /before completion/);
  }
  await assert.rejects(readEvents(new Response('not json'), () => {}), /unreadable/);
});

test('provider failure preserves public error code', async () => {
  await assert.rejects(readEvents(new Response('{"type":"error","code":"budget","message":"Limit reached"}'), () => {}),
    error => error.code === 'budget' && error.message === 'Limit reached');
});

test('HTTP validation details are readable', async () => {
  const error = await responseError(Response.json({detail:[{loc:['body','prompt'],msg:'Too short'}]}, {status:422}));
  assert.equal(error.message, 'prompt: Too short');
  assert.equal(error.status, 422);
  assert.match((await responseError(new Response('not json', {status:503}))).message, /503/);
});
