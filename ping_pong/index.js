const http = require('http')

const port = process.env.PORT || 3000
let counter = 0

http.createServer((req, res) => {
  if (req.url.startsWith('/pingpong')) {
    res.writeHead(200, { 'Content-Type': 'text/plain' })
    res.end(`pong ${counter}\n`)
    counter += 1
    return
  }
  res.writeHead(404); res.end()
}).listen(port, () => console.log(`Server started in port ${port}`))
