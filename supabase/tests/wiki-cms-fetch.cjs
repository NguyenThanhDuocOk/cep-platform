// Restrict production-server regression traffic to the isolated loopback provider.
// The build may contain the workspace's normal Supabase URL.
const originalFetch = globalThis.fetch;
globalThis.fetch = (input, options) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (url.hostname.endsWith('.supabase.co')) {
    const destination = new URL(url.pathname + url.search, 'http://127.0.0.1:46055');
    return originalFetch(destination, options);
  }
  if (url.hostname !== '127.0.0.1') throw new Error('Unexpected external request during WIKI-001 regression');
  return originalFetch(input, options);
};
