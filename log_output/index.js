const crypto = require('crypto')

const randomString = crypto.randomUUID()

const print = () => console.log(`${new Date().toISOString()}: ${randomString}`)
print()
setInterval(print, 5000)
