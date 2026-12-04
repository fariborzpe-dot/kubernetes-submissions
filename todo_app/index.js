const http = require('http')

const port = process.env.PORT || 3000

http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' })
  res.end('todo app\n')
}).listen(port, () => console.log(`Server started in port ${port}`))
