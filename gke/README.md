# Chapter 4 (Google Kubernetes Engine): prepared files, NOT deployed

Everything here needs your own Google Cloud project. Claude has not created or run anything in the cloud.
Replace `PROJECT_ID` with your Google Cloud project id everywhere (one command:
`grep -rl PROJECT_ID gke project .github | xargs sed -i '' 's/PROJECT_ID/<your-id>/g'` on a Mac).

Images are expected in Artifact Registry: `europe-north1-docker.pkg.dev/PROJECT_ID/dwk/<name>:<tag>`.
Push them with: `docker build --platform linux/amd64 -t <that-name> <folder>` and `docker push <that-name>`
(after `gcloud auth configure-docker europe-north1-docker.pkg.dev`).

## 3.9 DBaaS vs DIY (Google Cloud SQL vs Postgres in our own StatefulSet) (DRAFT, rewrite in your words)

| | DBaaS (e.g. Cloud SQL) | DIY (Postgres StatefulSet + disk) |
|---|---|---|
| Setting up (work) | Create an instance (console or one gcloud command), create the database and user, decide how the pods connect (private IP or the Cloud SQL Auth Proxy as a sidecar), put the password in a Secret. About an hour the first time. | Our own manifests: StatefulSet, headless Service, Secret, PersistentVolumeClaim. We already have them from part 2 and GKE makes the disk by itself. Minutes. |
| Setting up (cost) | Billed per hour while the instance exists, even if nobody uses it, plus storage and backups. The smallest instance costs more than the disk of a small Postgres pod. Check the Google pricing calculator for the current numbers. | No extra price except the disk (a few cents per GB per month) and the CPU and memory the pod takes from our nodes. |
| Maintenance | Google patches the operating system and Postgres minor versions in a maintenance window, watches disk and memory, and can grow storage automatically. Major version upgrades are a button, but still need testing. | We do it: update the image, plan the downtime, resize the volume, watch the disk, and fix a crashed pod or corrupt data ourselves. |
| Backups | Automatic daily backups and point in time recovery (restore to any second in the last days). Restore is a few clicks or one gcloud command. | Nothing by default. We build it: the CronJob with pg_dump to a bucket (exercise 3.10) and/or disk snapshots. We must also test restores ourselves. A restore is `psql < dump.sql` into a new database (it works, but it is manual and only as new as the last dump, up to 24 hours old). |
| Availability | High availability option: a standby in another zone with automatic failover. | One replica on one disk. If the node or zone fails, the app has no database until Kubernetes starts the pod again. |
| Control | Limited: no superuser, a fixed list of extensions and settings. | Full: any version, extension and setting. |
| Lock in | Cloud SQL is Google specific (connection method, users, backups). Moving out means a dump and restore. | The same manifests run on any Kubernetes. |

In short: DBaaS costs more money but much less work and risk, and its backups are the biggest gain. DIY is cheaper and portable, but backups, upgrades and failure handling are our own job. For a small hobby app DIY with the 3.10 backup is enough. For an app where losing a day of data is a problem, use DBaaS.

## Your steps for chapter 4 (all need your Google Cloud account and your approval for the card)
1. Create a Google Cloud project and enable billing (free trial credit). **Only after you approve.**
2. `gcloud services enable container.googleapis.com`, then
   `gcloud container clusters create dwk-cluster --zone=europe-north1-b --cluster-version=1.36 --disk-size=32 --num-nodes=4 --machine-type=e2-small`
   (the size and version from the course page; e2-micro is too small for this project).
3. Create Artifact Registry repo `dwk` in europe-north1 and push the images (see top of this file).
4. 3.1 `kubectl apply -k gke/3.1`, 3.2 `kubectl apply -k gke/3.2`, 3.3-3.4 `kubectl apply -k gke/3.3`.
5. 3.5 `kubectl apply -k gke/project`.
6. 3.6-3.8: create a deploy service account, add secrets GKE_SA_KEY and GKE_PROJECT in GitHub; push to main.
7. 3.10: create the bucket and the storage-sa-key secret (commands in gke/project/backup-cronjob.yaml).
8. 3.12: in Cloud Console > Logging, take a screenshot of the log line when a todo is created; add it to the repo.
9. When you are done with a chapter, delete the cluster so it does not keep costing money:
   `gcloud container clusters delete dwk-cluster --zone=europe-north1-b`.

## 3.12 Logs in Google Cloud (Cloud Logging)
GKE sends container logs to Cloud Logging by default, nothing to install. The backend prints a line when a todo is created
(`TODO CREATED id=4: ...`). To see it: Cloud Console > Logging > Logs Explorer, then use this query and press Run query:

    resource.type="k8s_container"
    resource.labels.namespace_name="project"
    resource.labels.container_name="todo-backend"
    textPayload:"TODO CREATED"

Create a todo in the app first. Take a screenshot of the matching line and add it to the repository (this part is yours:
it needs your Google Cloud account; it has not been tried).

## Run exercises 3.1-3.11 on a local cluster (no Google Cloud)
Most of this folder also runs on a local k3s or k3d cluster. Replace `PROJECT_ID` with anything (images must exist locally with
the same names, or be pushed to a local registry). What differs from GKE:
- 3.1: a LoadBalancer service gets an address from k3s (servicelb), on the node's port 80.
- 3.2: needs an Ingress controller (the one k3s ships, Traefik, is fine).
- 3.3-3.4: install Envoy Gateway and use `kubectl apply -k gke/3.3-local` (GatewayClass `eg`, no GKE HealthCheckPolicy).
- 3.5-3.8 and 3.11: apply `gke/project` (the Ingress needs an Ingress controller). The GitHub Actions steps need GitHub, Artifact Registry and a GKE cluster.
- 3.10: the pg_dump step works anywhere. The upload to Cloud Storage needs a bucket and a service account (or Workload Identity).
- 3.12: Cloud Logging only exists on GKE. Locally use `kubectl logs deploy/todo-backend-dep -n project`.
