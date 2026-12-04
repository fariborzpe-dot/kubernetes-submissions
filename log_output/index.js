const http = require('http')
const crypto = require('crypto')

const port = process.env.PORT || 3000
const randomString = crypto.randomUUID()
const status = () => `${new Date().toISOString()}: ${randomString}`

console.log(status())
setInterval(() => console.log(status()), 5000)

http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' })
  res.end(status() + '\n')
}).listen(port, () => console.log(`Server started in port ${port}`))
