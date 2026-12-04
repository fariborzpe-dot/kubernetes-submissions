// Exercise 4.6: broadcaster. Listens to NATS subject "todos" and forwards each
// message to a chat webhook. All replicas join the same queue group, so each
// message is handled by exactly one replica (6 replicas, no duplicates).
// WEBHOOK_URL is generic: any service that accepts a JSON POST works
// (Discord expects {"content": ...}, Slack and Telegram bots use {"text": ...};
// we send both fields). With no WEBHOOK_URL the message is only logged.
const { connect, JSONCodec } = require('nats')

const jc = JSONCodec()
const webhook = process.env.WEBHOOK_URL
const replica = process.env.HOSTNAME || 'local'

const describe = ({ action, todo }) =>
  `A todo was ${action}: "${todo.text}" (id ${todo.id}, done: ${todo.done ? 'yes' : 'no'})`

const send = async (text) => {
  if (!webhook) return console.log(`[${replica}] (no WEBHOOK_URL) ${text}`)
  const res = await fetch(webhook, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content: text, text, user: 'bot' }),
  })
  console.log(`[${replica}] sent to webhook, status ${res.status}: ${text}`)
}

const main = async () => {
  for (;;) {
    try {
      const nc = await connect({ servers: process.env.NATS_URL })
      console.log(`[${replica}] connected to NATS, queue group "broadcaster"`)
      const sub = nc.subscribe('todos', { queue: 'broadcaster' })
      for await (const m of sub) {
        try { await send(describe(jc.decode(m.data))) } catch (err) { console.log('send failed:', err.message) }
      }
    } catch (err) {
      console.log('NATS not ready, retrying in 3 s:', err.message)
      await new Promise((r) => setTimeout(r, 3000))
    }
  }
}
main()
