// Stream framing and public error messages, independent of the studio DOM.
export async function responseError(response) {
  const body = await response.json().catch(() => null);
  const detail = body?.detail;
  const message = typeof detail === 'string' ? detail
    : Array.isArray(detail) ? detail.map(e => `${(e.loc || []).filter(x=>x!=='body').join('.') || 'Request'}: ${e.msg || 'Invalid value'}`).join('; ')
    : `Request failed (${response.status}). Check the local server and try again.`;
  const error = new Error(message);
  error.status = response.status;
  if (body?.code) Object.assign(error, { code: body.code, back_at: body.back_at, wait: body.wait });
  return error;
}

export async function readEvents(response, onEvent) {
  if (!response.body) throw new Error('The local server returned an empty stream.');
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '', terminal = false;
  async function consume(line) {
    if (!line.trim()) return;
    let event;
    try { event = JSON.parse(line); }
    catch { throw new Error('The local server returned an unreadable event. Restart it and refresh the page.'); }
    if (event.type === 'error') {
      const error = new Error(event.message || 'The forge operation failed.');
      error.code = event.code;
      error.back_at = event.back_at;
      throw error;
    }
    terminal ||= event.type === 'done' || event.type === 'rejected';
    await onEvent(event);
  }
  try {
    while (true) {
      let chunk;
      try { chunk = await reader.read(); }
      catch { throw new Error('Connection to the local server was interrupted. This creature may be incomplete; check the server before retrying.'); }
      buffer += chunk.value || '';
      const lines = buffer.split('\n');
      buffer = lines.pop();
      for (const line of lines) await consume(line);
      if (chunk.done) { await consume(buffer); break; }
    }
    if (!terminal) throw new Error('The run ended before completion. Check the local server before retrying; partial results are not a finished creature.');
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
