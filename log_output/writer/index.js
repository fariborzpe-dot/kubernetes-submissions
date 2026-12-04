const fs = require('fs')
const crypto = require('crypto')
const path = require('path')

const dir = process.env.SHARED_DIR || '/usr/src/app/files'
const file = path.join(dir, 'log.txt')
const randomString = crypto.randomUUID()

fs.mkdirSync(dir, { recursive: true })

const write = () => {
  const line = `${new Date().toISOString()}: ${randomString}`
  console.log(line)
  fs.writeFileSync(file, line)
}
write()
setInterval(write, 5000)
