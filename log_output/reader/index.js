const http = require('http')
const fs = require('fs')
const path = require('path')

const port = process.env.PORT || 3000
const file = path.join(process.env.SHARED_DIR || '/usr/src/app/files', 'log.txt')

http.createServer((req, res) => {
  let line = 'no log yet'
  try { line = fs.readFileSync(file, 'utf8') } catch { /* not written yet */ }
  res.writeHead(200, { 'Content-Type': 'text/plain' })
  res.end(line + '\n')
}).listen(port, () => console.log(`Server started in port ${port}`))
