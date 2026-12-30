import http from 'node:http'

const TIMER_PATH = '/api/v0/timers'
const HEALTH_PATH = '/healthz'

function setCorsHeaders(response) {
  response.setHeader('Access-Control-Allow-Origin', '*')
  response.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  response.setHeader('Access-Control-Allow-Headers', 'Content-Type')
}

function sendJson(response, statusCode, body) {
  response.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
  })
  response.end(JSON.stringify(body))
}

export function createServer({ now = Date.now, intervalMs = 500 } = {}) {
  return http.createServer((request, response) => {
    setCorsHeaders(response)

    if (request.method === 'OPTIONS') {
      response.writeHead(204)
      response.end()
      return
    }

    const pathname = new URL(request.url ?? '/', 'http://localhost').pathname

    if (pathname === HEALTH_PATH) {
      if (request.method !== 'GET') {
        response.setHeader('Allow', 'GET, OPTIONS')
        sendJson(response, 405, { error: 'Method not allowed' })
        return
      }

      sendJson(response, 200, { status: 'ok' })
      return
    }

    if (pathname !== TIMER_PATH) {
      sendJson(response, 404, { error: 'Not found' })
      return
    }

    if (request.method !== 'GET') {
      response.setHeader('Allow', 'GET, OPTIONS')
      sendJson(response, 405, { error: 'Method not allowed' })
      return
    }

    response.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    })

    const sendTime = () => {
      if (!response.destroyed && !response.writableEnded) {
        response.write(`data: ${now()}\n\n`)
      }
    }

    sendTime()
    const interval = setInterval(sendTime, intervalMs)
    response.on('close', () => clearInterval(interval))
  })
}

export function startServer({
  port = Number(process.env.PORT ?? 8900),
  host = '0.0.0.0',
} = {}) {
  const server = createServer()
  server.listen(port, host, () => {
    console.log(`Habit Lens backend listening on http://${host}:${port}`)
  })

  return server
}

export default startServer
