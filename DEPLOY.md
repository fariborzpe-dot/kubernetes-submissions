# Running the exercises on a Mac (local k3d cluster)

One-time setup:
1. Install Docker Desktop and start it.
2. In Terminal: `brew install k3d kubectl`
3. Create the cluster (port 8081 on the Mac goes to the cluster's ingress):
   `k3d cluster create -a 2 --port 8081:80@loadbalancer`
4. For the persistent volume (1.11 onwards):
   `docker exec k3d-k3s-default-agent-0 mkdir -p /tmp/kube`

Build an image and load it into the cluster (example for 2.2):
```
docker build -t todo-backend:2.2 todo_backend
k3d image import todo-backend:2.2
```

| Exercise | Build and import | Apply | Check |
|---|---|---|---|
| 1.1 | `docker build -t log-output:1.1 log_output && k3d image import log-output:1.1` | `kubectl create deployment log-output-dep --image=log-output:1.1` | `kubectl logs -f deploy/log-output-dep` |
| 1.2 | `docker build -t todo-app:1.2 todo_app && k3d image import todo-app:1.2` | `kubectl create deployment todo-app-dep --image=todo-app:1.2` | `kubectl logs deploy/todo-app-dep` shows "Server started in port 3000" |
| 1.3 | build log-output:1.3 the same way | `kubectl apply -f log_output/manifests/deployment.yaml` | logs |
| 1.4 | build todo-app:1.4 | `kubectl apply -f todo_app/manifests/deployment.yaml` | logs |
| 1.5 | build todo-app:1.5 | apply deployment | `kubectl port-forward deploy/todo-app-dep 3003:3000`, open http://localhost:3003 |
| 1.6 | (cluster needs `--port 8082:30080@agent:0`) | `kubectl apply -f todo_app/manifests/` | http://localhost:8082 |
| 1.7 | build log-output:1.7 | `kubectl apply -f log_output/manifests/` | http://localhost:8081 |
| 1.8 | build todo-app:1.5 or later | `kubectl apply -f todo_app/manifests/` | http://localhost:8081 |
| 1.9 | build ping-pong:1.9 | `kubectl apply -f ping_pong/manifests/ -f log_output/manifests/ -f todo_app/manifests/` | http://localhost:8081/pingpong; todo: `curl -H "Host: todo.localhost" localhost:8081` |
| 1.10 | build log-output-writer:1.10 (log_output/writer) and log-output-reader:1.10 (log_output/reader) | `kubectl apply -f log_output/manifests/` | http://localhost:8081 |
| 1.11 | build log-output-reader:1.11 and ping-pong:1.11 | `kubectl apply -f volumes/ -f ping_pong/manifests/ -f log_output/manifests/` | refresh /pingpong, then / shows "Ping / Pongs: N"; delete the ping-pong pod and check the count stays |
| 1.12 | build todo-app:1.12 | `kubectl apply -f todo_app/manifests/` | image stays 10 min; `curl -H "Host: todo.localhost" localhost:8081/shutdown` restarts the pod and the cached image remains |
| 1.13 | build todo-app:1.13 | apply | form + list visible |
| 2.1 | build ping-pong:2.1 and log-output-reader:2.1 | apply ping_pong and log_output manifests | / shows "Ping / Pongs: N" without the shared file |
| 2.2 | build todo-backend:2.2 and todo-app:2.2 | `kubectl apply -f todo_backend/manifests/ -f todo_app/manifests/` | add a todo in the form; it appears in the list |

| 2.3 | rebuild nothing | `kubectl apply -f exercises/namespace.yaml -f volumes/ -f ping_pong/manifests/ -f log_output/manifests/` | `kubectl get all -n exercises` |
| 2.4 | (also `docker exec k3d-k3s-default-agent-0 mkdir -p /tmp/kube-project`) | `kubectl apply -f project/namespace.yaml -f project/persistentvolume.yaml -f todo_backend/manifests/ -f todo_app/manifests/` | `kubectl get all -n project` |
| 2.5 | build log-output-reader:2.5 | `kubectl apply -f log_output/manifests/` | / shows "file content" and "MESSAGE=hello world" lines |
| 2.6 | build todo-app:2.6 and todo-backend:2.6 | `kubectl apply -f project/configmap.yaml -f todo_backend/manifests/ -f todo_app/manifests/` | app works; a 141-character todo is refused |
| 2.7 | build ping-pong:2.7 (ping_pong) | `kubectl apply -f postgres_exercises/ -f ping_pong/manifests/` | `kubectl get statefulset -n exercises`; /pingpong counts up; delete the ping-pong pod and the count stays (it is in Postgres) |
| 2.8 | build todo-backend:2.8 (todo_backend) | `kubectl apply -f project/db-secret.yaml -f project/configmap.yaml -f project/postgres.yaml -f todo_backend/manifests/` | add todos, delete the backend pod: the todos are still there |
| 2.9 | build todo-cron:2.9 (todo_cron) | `kubectl apply -f todo_cron/manifests/` | test now without waiting an hour: `kubectl create job -n project --from=cronjob/random-wiki-todo test-run`; a "Read https://en.wikipedia.org/wiki/..." todo appears |
| 2.10 | build todo-backend:2.10 | `kubectl apply -f todo_backend/manifests/`; install Grafana + Loki with Helm as in the course section "Monitoring" | send a too-long todo: first `kubectl port-forward -n project svc/todo-backend-svc 2348:2348`, then in a second terminal `curl -X POST -d '{"text":"<150 characters>"}' localhost:2348/todos`; in Grafana Explore pick Loki and search `{namespace="project"} \|= "TODO REFUSED"`; take a screenshot for the release |
| 4.1 | build ping-pong:4.1 and log-output-reader:4.1 | apply everything except postgres_exercises/statefulset.yaml first: `kubectl apply -f ping_pong/manifests/ -f log_output/manifests/`; then `kubectl apply -f postgres_exercises/` | `kubectl get po -n exercises`: first 0/1 and 1/2, after the database 1/1 and 2/2 |
| 4.2 | build todo-app:4.2 and todo-backend:4.2 | `kubectl apply -f todo_backend/manifests/ -f todo_app/manifests/` | press "Break the app"; within about 30 s `kubectl get po -n project` shows a restart and the app works again |
| 4.3 | nothing to build | see monitoring/4.3-prometheus-query.md | the query returns the number of StatefulSet pods; screenshot |
| 4.4 | install Argo Rollouts (command in rollouts/ping-pong-rollout.yaml); delete the ping-pong Deployment | `kubectl apply -f rollouts/` then change the image tag to trigger an update | `kubectl argo rollouts get rollout ping-pong-rollout -n exercises --watch`: the canary passes; with a very low limit it is aborted and rolled back |
| 4.5 | build todo-app:4.5 and todo-backend:4.5 (`docker build -t todo-app:4.5 todo_app`, same for todo_backend) and load them into the cluster | `kubectl apply -f todo_backend/manifests/ -f todo_app/manifests/` | open the app: each todo has a "Mark as done" button and moves to the Done list. Backend: `PUT /todos/<id>` with `{"done":true}` (tested with Docker and Postgres 18 on 4 Dec) |
| 4.6 | build todo-backend:4.6 and broadcaster:4.6 (`docker build -t broadcaster:4.6 broadcaster`); copy broadcaster/manifests/webhook-secret.example.yaml to webhook-secret.yaml with your own chat webhook URL (your step: create the webhook in Discord/Slack/Telegram) | `kubectl apply -f project/configmap.yaml -f project/nats.yaml -f todo_backend/manifests/ -f broadcaster/manifests/` | add or finish a todo: one chat message per event although 6 broadcaster pods run (tested 4 Dec with Docker: 5 events gave exactly 5 webhook calls spread over 6 replicas) |
| 4.7 | install Argo CD (commands in argocd/log-output-app.yaml); add DOCKERHUB_USERNAME and DOCKERHUB_TOKEN as GitHub repository secrets; put your repo URL in argocd/log-output-app.yaml | `kubectl apply -n argocd -f argocd/log-output-app.yaml` | change log_output/reader/index.js and push: the workflow builds new images and commits the new tags to log_output/kustomization.yaml; Argo CD shows log-output Synced with the new image (render checked with kubectl kustomize on 4 Dec) |
| 4.8 | apply the secrets once (`kubectl apply -f project/db-secret.yaml -f broadcaster/manifests/webhook-secret.yaml`); same Docker Hub secrets as 4.7; put your repo URL in argocd/project-app.yaml | `kubectl apply -n argocd -f argocd/project-app.yaml` | push a change to todo_app/index.js on main: the workflow builds 4 images and commits new tags to gitops/project/base; Argo CD shows project Synced (base renders 14 objects with kubectl kustomize, 4 Dec) |
| 4.9 | apply the secrets in both namespaces (`kubectl create ns staging; kubectl create ns production; kubectl apply -n staging -f project/db-secret.yaml; kubectl apply -n production -f project/db-secret.yaml -f broadcaster/manifests/webhook-secret.yaml`, after removing the hard-coded `namespace: project` line from the two secret files); delete the 4.8 project Application | `kubectl apply -n argocd -f argocd/project-staging-app.yaml -f argocd/project-production-app.yaml` | push to main: staging updates (staging.todo.localhost, broadcaster only logs, no backup); `git tag v1.0 && git push --tags`: production updates (todo.localhost, webhook, nightly db-backup CronJob). Both overlays render correctly with kubectl kustomize (4 Dec) |
| 4.10 | run `sh config_repo/make-config-repo.sh ../project-config`, create a new GitHub repo project-config and push that folder to it; in the code repo add secret CONFIG_REPO_TOKEN (fine-grained token, write access to project-config) and variable CONFIG_REPO=YOUR-USER/project-config; delete the 4.9 Applications | `kubectl apply -n argocd -f ../project-config/argocd/` | push to main: a commit appears in project-config/overlays/staging and staging updates; push a tag: same for production. Generated config repo renders the same 14/16 objects as 4.9 (tested 4 Dec) |
| 5.1 | build the controller: `docker build -t dummysite-controller:5.1 dummysite` and load it into the cluster | `kubectl apply -f dummysite/manifests/crd.yaml -f dummysite/manifests/rbac.yaml -f dummysite/manifests/deployment.yaml`, then `kubectl apply -f dummysite/manifests/example-dummysite.yaml` | `kubectl get dummysites` shows example-site; `kubectl port-forward svc/example-site 8080:80` shows the copy of example.com; deleting the DummySite removes its Deployment and Service. Tested 4 Dec: controller against a fake API (creates both objects with owner references), and the busybox+nginx copy pattern in Docker served example.com |
| 5.2 | install istioctl and Istio ambient on a k3d cluster without Traefik (all steps in istio/5.2-ISTIO-SETUP.md) | Bookinfo sample + Kiali (Prometheus URL set in kiali.yaml) | follow the getting-started steps until Clean up; screenshot of Kiali |
| 5.3 | `kubectl label namespace exercises istio.io/dataplane-mode=ambient`; `istioctl waypoint apply -n exercises --enroll-namespace --wait`; build greeter:5.3 and log-output-reader:5.3 | `kubectl apply -f greeter/manifests/ -f log_output/manifests/deployment.yaml` | log output shows "greetings: hello from v1" about 75% of the time, v2 about 25%; Kiali shows the split (reader + greeter tested locally 4 Dec) |
| 5.4 | nothing to build (public curl and nginx images) | `kubectl apply -f wikipedia/manifests/wikipedia.yaml` | `kubectl port-forward -n exercises svc/wikipedia-svc 8081:2350`: the Kubernetes article first, a random article after 5-15 minutes (`kubectl logs deploy/wikipedia -c random-page -n exercises`) |
| 5.5 | read and edit serverless/5.5-PLATFORM-COMPARISON-DRAFT.md (your opinion piece) | submit the bullet points | - |
| 5.6 | new k3d cluster and Knative Serving + Kourier + sslip.io (steps in serverless/5.6-KNATIVE-STEPS.md) | try hello, autoscaling, traffic splitting | `kubectl get pods -n knative-serving` all Running; curl with the Host header answers |
| 5.7 | delete the old ping-pong Deployment and Service | `kubectl apply -f serverless/ping-pong-ksvc.yaml` then `kubectl patch -n exercises deployment log-output-dep --patch-file serverless/log-output-patch.yaml` | `kubectl get ksvc -n exercises` shows ping-pong Ready; the log output page shows the pong count; ping-pong scales to zero when idle |
| 5.8 | circle the logos on the CNCF landscape picture; add your outside-the-course lines to serverless/5.8-LANDSCAPE-DRAFT.md | submit the picture and list | - |
| 5.9 | - | submit your repository URL | - |

After each exercise works on your Mac:
- Make a GitHub release whose tag is the exercise number (e.g. `1.1`).
- Submit the release link on the course page.

## Notes from the local check (7 Dec 2026)
- 1.4: if you made the Deployment with `kubectl create deployment todo-app-dep` in 1.2, run `kubectl delete deployment todo-app-dep` first; `kubectl apply` cannot change the selector.
- 1.11 to 2.3: volumes/persistentvolume.yaml pins the volume to the node named `k3d-k3s-default-agent-0`. Use `k3d cluster create -a 2` as above (the node has that name). On any other cluster change the name in the file.
- 2.1 and 2.3: apply `volumes/` too (the ping-pong Deployment still mounts the claim at that tag). If you delete a namespace that held the claim, delete the old PersistentVolume (`kubectl delete pv shared-pv`) and apply `volumes/` again, because the volume stays "Released".
- 2.9: Wikipedia rejects requests without a User-Agent (HTTP 429), so the script sends one.
- 5.1: use `kubectl get dummysites` (the short name `ds` belongs to DaemonSets).
