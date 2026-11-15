// Read-only: exits 0 only when the API answers /healthz with {"status":"ok"}
// and the Vite UI serves the Ledgerline shell. Prints what it saw either way.
const checks = [
  ['api', 'http://localhost:3000/healthz', (body) => body.includes('"status":"ok"')],
  ['ui', 'http://localhost:5173/', (body) => body.includes('<div id="root">')],
];

let ok = true;
for (const [name, url, valid] of checks) {
  try {
    const response = await fetch(url);
    const body = await response.text();
    const pass = response.ok && valid(body);
    console.log(`${pass ? 'ok  ' : 'FAIL'} ${name} ${url} -> ${response.status}`);
    ok &&= pass;
  } catch (error) {
    console.log(`FAIL ${name} ${url} -> ${error.cause?.code ?? error.message}`);
    ok = false;
  }
}
// exitCode, not process.exit(): exiting with fetch sockets still open trips a
// libuv assertion on Windows.
process.exitCode = ok ? 0 : 1;
