const http = require('http')

const port = process.env.PORT
const maxLength = Number(process.env.MAX_TODO_LENGTH)
const todos = [{ id: 1, text: 'Learn JavaScript' }, { id: 2, text: 'Learn React' }]

const readBody = (req) => new Promise((resolve) => {
  let data = ''
  req.on('data', (c) => { data += c })
  req.on('end', () => resolve(data))
})

http.createServer(async (req, res) => {
  if (req.url === '/todos' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' })
    return res.end(JSON.stringify(todos))
  }
  if (req.url === '/todos' && req.method === 'POST') {
    let body = {}
    try { body = JSON.parse(await readBody(req)) } catch { /* empty */ }
    const text = typeof body.text === 'string' ? body.text.trim() : ''
    if (!text || text.length > maxLength) {
      res.writeHead(400, { 'Content-Type': 'application/json' })
      return res.end(JSON.stringify({ error: `todo must be 1-${maxLength} characters` }))
    }
    const todo = { id: todos.length + 1, text }
    todos.push(todo)
    res.writeHead(201, { 'Content-Type': 'application/json' })
    return res.end(JSON.stringify(todo))
  }
  res.writeHead(404); res.end()
}).listen(port, () => console.log(`todo-backend started in port ${port}`))
