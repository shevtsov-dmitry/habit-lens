import { createServer } from '../src/server.mjs'

const server = createServer({
  now: () => 1_700_000_000_000,
  intervalMs: 20,
})

try {
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })

  const address = server.address()
  const baseUrl = `http://127.0.0.1:${address.port}`

  const health = await fetch(`${baseUrl}/healthz`)
  if (health.status !== 200 || (await health.json()).status !== 'ok') {
    throw new Error(
      'Health check endpoint did not return the expected response'
    )
  }

  const missing = await fetch(`${baseUrl}/not-found`)
  if (missing.status !== 404 || (await missing.json()).error !== 'Not found') {
    throw new Error('Unknown routes should return a JSON 404 response')
  }

  const wrongMethod = await fetch(`${baseUrl}/healthz`, { method: 'POST' })
  if (
    wrongMethod.status !== 405 ||
    wrongMethod.headers.get('allow') !== 'GET, OPTIONS'
  ) {
    throw new Error(
      'Unsupported methods should return a 405 response and Allow header'
    )
  }

  const preflight = await fetch(`${baseUrl}/api/v0/timers`, {
    method: 'OPTIONS',
  })
  if (
    preflight.status !== 204 ||
    preflight.headers.get('access-control-allow-origin') !== '*'
  ) {
    throw new Error(
      'CORS preflight should return 204 and an allow-origin header'
    )
  }

  const timersResponse = await fetch(`${baseUrl}/api/v0/timers`)
  if (
    timersResponse.status !== 200 ||
    !timersResponse.headers.get('content-type')?.startsWith('text/event-stream')
  ) {
    throw new Error('Timer endpoint should open an event stream')
  }

  const reader = timersResponse.body.getReader()
  const decoder = new TextDecoder()
  let eventText = ''
  while ((eventText.match(/data: 1700000000000\n\n/g) ?? []).length < 2) {
    const { value, done } = await reader.read()
    if (done) throw new Error('Timer stream closed before sending a heartbeat')
    eventText += decoder.decode(value)
  }

  await reader.cancel()
  console.log('Backend API tests passed')
} finally {
  await new Promise((resolve) => server.close(resolve))
}
