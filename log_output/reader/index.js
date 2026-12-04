const http = require('http')
const fs = require('fs')
const path = require('path')

const port = process.env.PORT || 3000
const file = path.join(process.env.SHARED_DIR || '/usr/src/app/files', 'log.txt')
const pongFile = path.join(process.env.PONG_DIR || '/usr/src/app/data', 'pongs.txt')

const read = (f, fallback) => { try { return fs.readFileSync(f, 'utf8') } catch { return fallback } }

http.createServer((req, res) => {
  const line = read(file, 'no log yet')
  const pongs = read(pongFile, '0')
  res.writeHead(200, { 'Content-Type': 'text/plain' })
  res.end(`${line}.\nPing / Pongs: ${pongs}\n`)
}).listen(port, () => console.log(`Server started in port ${port}`))
