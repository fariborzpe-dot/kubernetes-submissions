# Project configuration repository (DevOps with Kubernetes, exercise 4.10)

This repository holds only Kubernetes configuration. The application code lives in the code repository.

- `base/`: all project manifests (database, NATS, todo app, backend, cron job, broadcaster).
- `overlays/staging`: namespace `staging`; the broadcaster only logs, and there is no database backup.
- `overlays/production`: namespace `production`; it uses the webhook and has a nightly database backup.
- `argocd/`: one Argo CD Application per environment, both following this repository's `main` branch.

The code repository's workflow (`project-gitops.yaml`) builds the images. It then commits the new image tags into `overlays/staging` (for every commit to main) or `overlays/production` (for every tag) in this repository. Argo CD deploys from here.

Secrets are applied by hand and are not stored here: `project-db-secret` in both namespaces, and `broadcaster-webhook` in production.
