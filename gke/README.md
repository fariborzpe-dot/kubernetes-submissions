# Chapter 4 (Google Kubernetes Engine): prepared files, NOT deployed

Everything here needs your own Google Cloud project. Claude has not created or run anything in the cloud.
Replace `PROJECT_ID` with your Google Cloud project id everywhere (one command:
`grep -rl PROJECT_ID gke project .github | xargs sed -i '' 's/PROJECT_ID/<your-id>/g'` on a Mac).

Images are expected in Artifact Registry: `europe-north1-docker.pkg.dev/PROJECT_ID/dwk/<name>:<tag>`.
Push them with: `docker build --platform linux/amd64 -t <that-name> <folder>` and `docker push <that-name>`
(after `gcloud auth configure-docker europe-north1-docker.pkg.dev`).
