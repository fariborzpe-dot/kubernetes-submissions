const http = require('http')
const fs = require('fs')
const path = require('path')

const port = process.env.PORT || 3000
const dir = process.env.PONG_DIR || '/usr/src/app/data'
const file = path.join(dir, 'pongs.txt')
fs.mkdirSync(dir, { recursive: true })
let counter = Number((() => { try { return fs.readFileSync(file, 'utf8') } catch { return '0' } })()) || 0

http.createServer((req, res) => {
  if (req.url === '/pings') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    return res.end(JSON.stringify({ pongs: counter }))
  }
  if (req.url.startsWith('/pingpong')) {
    res.writeHead(200, { 'Content-Type': 'text/plain' })
    res.end(`pong ${counter}\n`)
    counter += 1
    fs.writeFileSync(file, String(counter))
    return
  }
  res.writeHead(404); res.end()
}).listen(port, () => console.log(`Server started in port ${port}`))
