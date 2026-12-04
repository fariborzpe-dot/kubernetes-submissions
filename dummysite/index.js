// Exercise 5.1: DummySite controller.
// Watches DummySite objects through the Kubernetes REST API (no client library needed) and,
// for each new one, creates:
//   - a Deployment: an init container downloads website_url into a shared volume,
//     and nginx serves that copy;
//   - a Service in front of it.
// Both get an ownerReference to the DummySite, so deleting the DummySite deletes them too.
const fs = require('fs')
const https = require('https')

const SA = '/var/run/secrets/kubernetes.io/serviceaccount'
const API = process.env.KUBE_API || `https://${process.env.KUBERNETES_SERVICE_HOST}:${process.env.KUBERNETES_SERVICE_PORT}`
const token = process.env.KUBE_TOKEN || (fs.existsSync(`${SA}/token`) ? fs.readFileSync(`${SA}/token`, 'utf8') : '')
const ca = fs.existsSync(`${SA}/ca.crt`) ? fs.readFileSync(`${SA}/ca.crt`) : undefined
const agent = new https.Agent({ ca })

const request = (method, path, body) => new Promise((resolve, reject) => {
  const url = new URL(path, API)
  const lib = url.protocol === 'http:' ? require('http') : https
  const req = lib.request(url, {
    method,
    agent: url.protocol === 'https:' ? agent : undefined,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
  }, (res) => {
    let data = ''
    res.on('data', (c) => { data += c })
    res.on('end', () => resolve({ status: res.statusCode, body: data }))
  })
  req.on('error', reject)
  if (body) req.write(JSON.stringify(body))
  req.end()
})

// Turn a name into a valid Kubernetes object name.
const safe = (s) => s.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 50)

const objectsFor = (site) => {
  const { name, namespace, uid } = site.metadata
  const url = site.spec.website_url
  const owner = [{ apiVersion: site.apiVersion, kind: site.kind, name, uid, controller: true, blockOwnerDeletion: true }]
  const labels = { app: safe(name), 'dummysite': safe(name) }
  const deployment = {
    apiVersion: 'apps/v1',
    kind: 'Deployment',
    metadata: { name: safe(name), namespace, labels, ownerReferences: owner },
    spec: {
      replicas: 1,
      selector: { matchLabels: labels },
      template: {
        metadata: { labels },
        spec: {
          volumes: [{ name: 'site', emptyDir: {} }],
          initContainers: [{
            name: 'fetch',
            image: 'busybox:1.36',
            // -O writes the page as index.html; --no-check-certificate keeps busybox wget simple.
            command: ['sh', '-c', `wget -q --no-check-certificate -O /site/index.html "$WEBSITE_URL" || echo "Could not fetch $WEBSITE_URL" > /site/index.html`],
            env: [{ name: 'WEBSITE_URL', value: url }],
            volumeMounts: [{ name: 'site', mountPath: '/site' }],
          }],
          containers: [{
            name: 'web',
            image: 'nginx:1.27-alpine',
            ports: [{ containerPort: 80 }],
            volumeMounts: [{ name: 'site', mountPath: '/usr/share/nginx/html' }],
          }],
        },
      },
    },
  }
  const service = {
    apiVersion: 'v1',
    kind: 'Service',
    metadata: { name: safe(name), namespace, labels, ownerReferences: owner },
    spec: { selector: labels, ports: [{ port: 80, targetPort: 80 }] },
  }
  return { deployment, service }
}

const create = async (path, obj) => {
  const res = await request('POST', path, obj)
  if (res.status === 201 || res.status === 200) console.log(`created ${obj.kind} ${obj.metadata.namespace}/${obj.metadata.name}`)
  else if (res.status === 409) console.log(`${obj.kind} ${obj.metadata.name} already exists`)
  else console.log(`failed to create ${obj.kind} ${obj.metadata.name}: ${res.status} ${res.body.slice(0, 200)}`)
}

const handle = async (event) => {
  const site = event.object
  if (!site || !site.metadata) return
  console.log(`${event.type} DummySite ${site.metadata.namespace}/${site.metadata.name} -> ${site.spec && site.spec.website_url}`)
  if (event.type !== 'ADDED') return // deletion is handled by Kubernetes garbage collection (ownerReferences)
  const { deployment, service } = objectsFor(site)
  const ns = site.metadata.namespace
  await create(`/apis/apps/v1/namespaces/${ns}/deployments`, deployment)
  await create(`/api/v1/namespaces/${ns}/services`, service)
}

// Watch all DummySites; reconnect when the watch ends (the API server closes watches regularly).
const watch = () => {
  const url = new URL('/apis/stable.dwk/v1/dummysites?watch=true', API)
  const lib = url.protocol === 'http:' ? require('http') : https
  const req = lib.get(url, {
    agent: url.protocol === 'https:' ? agent : undefined,
    headers: { Authorization: `Bearer ${token}` },
  }, (res) => {
    let buffer = ''
    res.on('data', (chunk) => {
      buffer += chunk
      const lines = buffer.split('\n')
      buffer = lines.pop()
      lines.filter(Boolean).forEach((line) => handle(JSON.parse(line)).catch((e) => console.log(e.message)))
    })
    res.on('end', () => { console.log('watch ended, reconnecting'); setTimeout(watch, 1000) })
  })
  req.on('error', (e) => { console.log('watch error:', e.message); setTimeout(watch, 3000) })
}

console.log('DummySite controller started, API', API)
watch()

module.exports = { objectsFor, safe }
