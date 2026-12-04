// Ping-pong app (exercise 2.7): the pong counter is stored in Postgres.
// Database connection settings come from environment variables (see manifests/):
//   PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE  (read automatically by the "pg" library)
const http = require('http')
const { Pool } = require('pg')

const port = process.env.PORT
const pool = new Pool()

// Create the table and the single counter row if they do not exist yet.
// Retries, because the database may still be starting when this pod starts.
const initDb = async () => {
  for (;;) {
    try {
      await pool.query('CREATE TABLE IF NOT EXISTS pongs (id INT PRIMARY KEY, count INT NOT NULL)')
      await pool.query('INSERT INTO pongs (id, count) VALUES (1, 0) ON CONFLICT (id) DO NOTHING')
      console.log('Database ready')
      return
    } catch (err) {
      console.log('Database not ready yet, retrying in 3 s:', err.message)
      await new Promise((r) => setTimeout(r, 3000))
    }
  }
}

const getCount = async () => (await pool.query('SELECT count FROM pongs WHERE id = 1')).rows[0].count

http.createServer(async (req, res) => {
  try {
    // Used by the log output app: current number of pongs as JSON.
    if (req.url === '/pings') {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      return res.end(JSON.stringify({ pongs: await getCount() }))
    }
    // Answer "pong N" and increase the counter in the database (one atomic statement).
    // Health check for Kubernetes and the Google load balancer (does not count a pong).
    // 4.1: ready only when the database answers.
    if (req.url === '/healthz') {
      try {
        await pool.query('SELECT 1')
        res.writeHead(200, { 'Content-Type': 'text/plain' })
        return res.end('ok\n')
      } catch {
        res.writeHead(500, { 'Content-Type': 'text/plain' })
        return res.end('no database connection\n')
      }
    }
    // "/" also answers, because in 3.4 the Gateway rewrites /pingpong to "/".
    if (req.url === '/' || req.url.startsWith('/pingpong')) {
      const { rows } = await pool.query('UPDATE pongs SET count = count + 1 WHERE id = 1 RETURNING count')
      res.writeHead(200, { 'Content-Type': 'text/plain' })
      return res.end(`pong ${rows[0].count - 1}\n`)
    }
    res.writeHead(404); res.end()
  } catch (err) {
    console.error(err)
    res.writeHead(500); res.end('database error\n')
  }
}).listen(port, () => console.log(`Server started in port ${port}`))

initDb()
