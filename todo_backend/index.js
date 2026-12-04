// Todo backend (exercises 2.8, 2.10, 4.5 and 4.6): todos are stored in Postgres.
// Settings come from env (ConfigMap project-config + Secret project-db-secret):
//   PORT, MAX_TODO_LENGTH, and PGHOST/PGPORT/PGUSER/PGPASSWORD/PGDATABASE for the "pg" library.
const http = require('http')
const { Pool } = require('pg')
const { connect, JSONCodec } = require('nats')

const port = process.env.PORT
const maxLength = Number(process.env.MAX_TODO_LENGTH)
const pool = new Pool()

// 4.6: every created or updated todo is published to NATS (subject "todos").
// NATS_URL comes from the ConfigMap; if NATS is down the API still works.
const jc = JSONCodec()
let nc = null
const connectNats = async () => {
  if (!process.env.NATS_URL) return
  for (;;) {
    try {
      nc = await connect({ servers: process.env.NATS_URL })
      console.log('Connected to NATS')
      return
    } catch (err) {
      console.log('NATS not ready yet, retrying in 3 s:', err.message)
      await new Promise((r) => setTimeout(r, 3000))
    }
  }
}
const publish = (action, todo) => {
  if (nc) nc.publish('todos', jc.encode({ action, todo }))
}

// Create the table (and two starter todos on first run). Retries while the DB starts.
const initDb = async () => {
  for (;;) {
    try {
      await pool.query('CREATE TABLE IF NOT EXISTS todos (id SERIAL PRIMARY KEY, text TEXT NOT NULL)')
      // 4.5: a todo can be marked done. ADD COLUMN IF NOT EXISTS keeps old databases working.
      await pool.query('ALTER TABLE todos ADD COLUMN IF NOT EXISTS done BOOLEAN NOT NULL DEFAULT false')
      const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM todos')
      if (rows[0].n === 0) {
        await pool.query("INSERT INTO todos (text) VALUES ('Learn JavaScript'), ('Learn React')")
      }
      console.log('Database ready')
      return
    } catch (err) {
      console.log('Database not ready yet, retrying in 3 s:', err.message)
      await new Promise((r) => setTimeout(r, 3000))
    }
  }
}

const readBody = (req) => new Promise((resolve) => {
  let data = ''
  req.on('data', (c) => { data += c })
  req.on('end', () => resolve(data))
})

const send = (res, status, obj) => {
  res.writeHead(status, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify(obj))
}

// Exercise 2.10: one log line per request, and a clear line for every todo
// that is accepted or refused. Kubernetes collects stdout, so Grafana/Loki can show them.
const log = (msg) => console.log(`${new Date().toISOString()} ${msg}`)

http.createServer(async (req, res) => {
  // 4.2: health check (not logged): healthy only when the database answers.
  if (req.url === '/healthz') {
    try {
      await pool.query('SELECT 1')
      return send(res, 200, { status: 'ok' })
    } catch {
      return send(res, 500, { status: 'no database connection' })
    }
  }
  log(`${req.method} ${req.url}`)
  try {
    if (req.url === '/todos' && req.method === 'GET') {
      const { rows } = await pool.query('SELECT id, text, done FROM todos ORDER BY id')
      return send(res, 200, rows)
    }
    if (req.url === '/todos' && req.method === 'POST') {
      let body = {}
      try { body = JSON.parse(await readBody(req)) } catch { /* empty */ }
      const text = typeof body.text === 'string' ? body.text.trim() : ''
      if (!text || text.length > maxLength) {
        log(`TODO REFUSED (${text.length} characters, limit ${maxLength}): ${text.slice(0, 50)}...`)
        return send(res, 400, { error: `todo must be 1-${maxLength} characters` })
      }
      // Parameterised query ($1): the text can never be run as SQL.
      const { rows } = await pool.query('INSERT INTO todos (text) VALUES ($1) RETURNING id, text, done', [text])
      log(`TODO CREATED id=${rows[0].id}: ${text}`)
      publish('created', rows[0])
      return send(res, 201, rows[0])
    }
    // 4.5: PUT /todos/<id> with {"done": true|false} (done defaults to true).
    const m = req.url.match(/^\/todos\/(\d+)$/)
    if (m && req.method === 'PUT') {
      let body = {}
      try { body = JSON.parse(await readBody(req)) } catch { /* empty */ }
      const done = body.done === undefined ? true : Boolean(body.done)
      const { rows } = await pool.query('UPDATE todos SET done = $1 WHERE id = $2 RETURNING id, text, done', [done, Number(m[1])])
      if (!rows.length) return send(res, 404, { error: 'todo not found' })
      log(`TODO UPDATED id=${rows[0].id} done=${rows[0].done}`)
      publish('updated', rows[0])
      return send(res, 200, rows[0])
    }
    res.writeHead(404); res.end()
  } catch (err) {
    console.error(err)
    send(res, 500, { error: 'database error' })
  }
}).listen(port, () => console.log(`todo-backend started in port ${port}`))

initDb()
connectNats()
