// Exercise 5.3: greeter service. Answers GET / with a greeting.
// VERSION is set per Deployment (v1 / v2) so the traffic split is visible in the log output.
const http = require('http')
const port = process.env.PORT || 3000
const version = process.env.VERSION || 'v1'
const greeting = process.env.GREETING || 'hello'

http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' })
  res.end(`${greeting} from ${version}`)
}).listen(port, () => console.log(`greeter ${version} listening on ${port}`))
