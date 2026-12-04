const http = require('http')
const fs = require('fs')
const path = require('path')

const port = process.env.PORT
const file = path.join(process.env.SHARED_DIR, 'log.txt')
const infoFile = process.env.INFO_FILE
const message = process.env.MESSAGE
const pingpongUrl = process.env.PINGPONG_URL
// 5.3: greeting from the greeter service (through the mesh, which splits traffic v1/v2).
const greeterUrl = process.env.GREETER_URL

const read = (f, fallback) => { try { return fs.readFileSync(f, 'utf8') } catch { return fallback } }

const getGreeting = () => (greeterUrl ? fetch(greeterUrl).then((r) => r.text()).catch(() => 'greeter unavailable') : Promise.resolve(null))

const getPongs = () => fetch(pingpongUrl).then((r) => r.json()).then((d) => d.pongs).catch(() => 'unavailable')

http.createServer(async (req, res) => {
  // 4.1: ready only when the ping-pong app answers.
  if (req.url === '/healthz') {
    const ok = await fetch(pingpongUrl).then((r) => r.ok).catch(() => false)
    res.writeHead(ok ? 200 : 500, { 'Content-Type': 'text/plain' })
    return res.end(ok ? 'ok\n' : 'ping-pong not reachable\n')
  }
  const line = read(file, 'no log yet')
  const info = read(infoFile, '').trim()
  const pongs = await getPongs()
  const greeting = await getGreeting()
  res.writeHead(200, { 'Content-Type': 'text/plain' })
  res.end(`file content: ${info}\nenv variable: MESSAGE=${message}\n${line}.\nPing / Pongs: ${pongs}\n${greeting === null ? '' : `greetings: ${greeting}\n`}`)
}).listen(port, () => console.log(`Server started in port ${port}`))
