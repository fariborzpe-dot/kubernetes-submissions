const http = require('http')
const fs = require('fs')
const path = require('path')
const https = require('https')

const port = process.env.PORT
const cacheDir = process.env.IMAGE_DIR
const imagePath = path.join(cacheDir, 'image.jpg')
const metaPath = path.join(cacheDir, 'meta.json')
const IMAGE_TTL_MS = Number(process.env.IMAGE_TTL_MS)
const imageUrl = process.env.IMAGE_URL
const maxLength = process.env.MAX_TODO_LENGTH
fs.mkdirSync(cacheDir, { recursive: true })

const readMeta = () => { try { return JSON.parse(fs.readFileSync(metaPath, 'utf8')) } catch { return { fetchedAt: 0, servedAfterExpiry: false } } }

const download = (url, dest) => new Promise((resolve, reject) => {
  https.get(url, (res) => {
    if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
      res.resume()
      return resolve(download(new URL(res.headers.location, url).toString(), dest))
    }
    if (res.statusCode !== 200) { res.resume(); return reject(new Error('status ' + res.statusCode)) }
    const out = fs.createWriteStream(dest)
    res.pipe(out)
    out.on('finish', () => out.close(resolve))
  }).on('error', reject)
})

// Keep the image for IMAGE_TTL_MS (10 minutes in the ConfigMap); after expiry serve the old one once more, then fetch a new one.
const ensureImage = async () => {
  const meta = readMeta()
  const exists = fs.existsSync(imagePath)
  const expired = Date.now() - meta.fetchedAt > IMAGE_TTL_MS
  if (exists && !expired) return
  if (exists && expired && !meta.servedAfterExpiry) {
    fs.writeFileSync(metaPath, JSON.stringify({ ...meta, servedAfterExpiry: true }))
    return
  }
  try {
    await download(imageUrl, imagePath + '.tmp')
    fs.renameSync(imagePath + '.tmp', imagePath)
    fs.writeFileSync(metaPath, JSON.stringify({ fetchedAt: Date.now(), servedAfterExpiry: false }))
  } catch (e) {
    console.log('image fetch failed:', e.message)
  }
}

const backend = process.env.TODO_BACKEND_URL
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

const page = (todos) => `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>The project App</title></head>
<body>
  <h1>The project App</h1>
  <img src="/image" alt="random" style="max-width:600px"/>
  <form method="POST" action="/todos">
    <input name="todo" maxlength="${maxLength}" placeholder="max ${maxLength} characters" required/>
    <button type="submit">Send</button>
  </form>
  <ul>${todos.map((t) => `<li>${esc(t.text)}</li>`).join('')}</ul>
  <p>DevOps with Kubernetes 2026</p>
</body></html>`

http.createServer(async (req, res) => {
  if (req.url === '/image') {
    await ensureImage()
    if (!fs.existsSync(imagePath)) { res.writeHead(503); return res.end('no image yet') }
    res.writeHead(200, { 'Content-Type': 'image/jpeg' })
    return fs.createReadStream(imagePath).pipe(res)
  }
  if (req.url === '/shutdown') { res.end('bye'); process.exit(1) }
  if (req.url === '/todos' && req.method === 'POST') {
    let data = ''
    req.on('data', (c) => { data += c })
    req.on('end', async () => {
      const text = new URLSearchParams(data).get('todo') || ''
      await fetch(backend, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) }).catch(() => {})
      res.writeHead(302, { Location: '/' }); res.end()
    })
    return
  }
  const todos = await fetch(backend).then((r) => r.json()).catch(() => [])
  res.writeHead(200, { 'Content-Type': 'text/html' })
  res.end(page(todos))
}).listen(port, () => console.log(`Server started in port ${port}`))
