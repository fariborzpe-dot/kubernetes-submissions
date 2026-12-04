const http = require('http')

const port = process.env.PORT || 3000

const page = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>The project App</title></head>
<body><h1>The project App</h1><p>DevOps with Kubernetes 2026</p></body></html>`

http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html' })
  res.end(page)
}).listen(port, () => console.log(`Server started in port ${port}`))
