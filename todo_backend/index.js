// Todo backend (exercises 2.8 and 2.10): todos are stored in Postgres.
// Settings come from env (ConfigMap project-config + Secret project-db-secret):
//   PORT, MAX_TODO_LENGTH, and PGHOST/PGPORT/PGUSER/PGPASSWORD/PGDATABASE for the "pg" library.
const http = require('http')
const { Pool } = require('pg')

const port = process.env.PORT
const maxLength = Number(process.env.MAX_TODO_LENGTH)
const pool = new Pool()

// Create the table (and two starter todos on first run). Retries while the DB starts.
const initDb = async () => {
  for (;;) {
    try {
      await pool.query('CREATE TABLE IF NOT EXISTS todos (id SERIAL PRIMARY KEY, text TEXT NOT NULL)')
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
      const { rows } = await pool.query('SELECT id, text FROM todos ORDER BY id')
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
      const { rows } = await pool.query('INSERT INTO todos (text) VALUES ($1) RETURNING id, text', [text])
      log(`TODO CREATED id=${rows[0].id}: ${text}`)
      return send(res, 201, rows[0])
    }
    res.writeHead(404); res.end()
  } catch (err) {
    console.error(err)
    send(res, 500, { error: 'database error' })
  }
}).listen(port, () => console.log(`todo-backend started in port ${port}`))

initDb()
