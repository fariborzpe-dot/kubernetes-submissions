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
| Setting up | A few clicks or one gcloud command; networking and users to configure | Our own manifests (StatefulSet, Service, Secret, PVC); we already have them |
| Cost | Paid per instance hour even when idle; usually more expensive | Only the cluster's nodes and disk; cheaper for small apps |
| Maintenance | Google patches, upgrades and monitors the database | We upgrade Postgres, watch disk space and fix problems ourselves |
| Backups | Automatic daily backups and point-in-time recovery, restore with one click | We must build them (exercise 3.10 CronJob) and test restores ourselves |
| Availability | High-availability option with automatic failover | One replica; if the node or disk fails, the app is down until fixed |
| Control | Limited (no superuser, fixed extensions) | Full control over version, settings and extensions |

In short: DBaaS costs more money but much less work and risk; DIY costs less money but more of our own time and responsibility.

## Your steps for chapter 4 (all need your Google Cloud account and your approval for the card)
1. Create a Google Cloud project and enable billing (free trial credit). **Only after you approve.**
2. `gcloud container clusters create dwk-cluster --zone=europe-north1-b --cluster-version=latest --disk-size=32 --num-nodes=3 --machine-type=e2-micro`
   (the course's suggested size; check the course page for the current recommendation).
3. Create Artifact Registry repo `dwk` in europe-north1 and push the images (see top of this file).
4. 3.1 `kubectl apply -k gke/3.1`, 3.2 `kubectl apply -k gke/3.2`, 3.3-3.4 `kubectl apply -k gke/3.3`.
5. 3.5 `kubectl apply -k gke/project`.
6. 3.6-3.8: create a deploy service account, add secrets GKE_SA_KEY and GKE_PROJECT in GitHub; push to main.
7. 3.10: create the bucket and the storage-sa-key secret (commands in gke/project/backup-cronjob.yaml).
8. 3.12: in Cloud Console > Logging, take a screenshot of the log line when a todo is created; add it to the repo.
9. When you are done with a chapter, delete the cluster so it does not keep costing money:
   `gcloud container clusters delete dwk-cluster --zone=europe-north1-b`.
