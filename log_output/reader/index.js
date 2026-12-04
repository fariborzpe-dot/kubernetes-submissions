const http = require('http')
const fs = require('fs')
const path = require('path')

const port = process.env.PORT || 3000
const file = path.join(process.env.SHARED_DIR || '/usr/src/app/files', 'log.txt')
const pingpongUrl = process.env.PINGPONG_URL || 'http://ping-pong-svc:2346/pings'

const read = (f, fallback) => { try { return fs.readFileSync(f, 'utf8') } catch { return fallback } }

const getPongs = () => fetch(pingpongUrl).then((r) => r.json()).then((d) => d.pongs).catch(() => 'unavailable')

http.createServer(async (req, res) => {
  const line = read(file, 'no log yet')
  const pongs = await getPongs()
  res.writeHead(200, { 'Content-Type': 'text/plain' })
  res.end(`${line}.\nPing / Pongs: ${pongs}\n`)
}).listen(port, () => console.log(`Server started in port ${port}`))
