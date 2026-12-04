#!/bin/sh
# 4.10: builds the separate CONFIGURATION repository for the project from this CODE repository.
# Usage: sh config_repo/make-config-repo.sh ../project-config
# Then: cd ../project-config && git init && git add . && git commit -m "Project configuration"
# and push it to a new GitHub repository (your step), for example YOUR-GITHUB-USER/project-config.
set -e
OUT=${1:-../project-config}
SRC=$(cd "$(dirname "$0")/.." && pwd)
mkdir -p "$OUT/base" "$OUT/overlays" "$OUT/argocd"
# All manifests go into base/ (the config repo must not depend on the code repo).
for f in project/namespace.yaml project/configmap.yaml project/persistentvolume.yaml project/postgres.yaml project/nats.yaml \
         todo_app/manifests/deployment.yaml todo_app/manifests/service.yaml todo_app/manifests/ingress.yaml \
         todo_backend/manifests/deployment.yaml todo_cron/manifests/cronjob.yaml broadcaster/manifests/deployment.yaml; do
  cp "$SRC/$f" "$OUT/base/$(echo "$f" | sed 's#/manifests/#-#; s#/#-#g')"
done
{
  echo "# Project configuration (base). Image tags are set per environment in overlays/."
  echo "apiVersion: kustomize.config.k8s.io/v1beta1"
  echo "kind: Kustomization"
  echo "resources:"
  for f in "$OUT"/base/*.yaml; do b=$(basename "$f"); [ "$b" = kustomization.yaml ] || echo "  - $b"; done
} > "$OUT/base/kustomization.yaml"
cp -r "$SRC/gitops/project/overlays/staging" "$SRC/gitops/project/overlays/production" "$OUT/overlays/"
for e in staging production; do
  sed "s#path: gitops/project/overlays/$e#path: overlays/$e#; s#YOUR-REPO.git#project-config.git#" "$SRC/argocd/project-$e-app.yaml" > "$OUT/argocd/project-$e-app.yaml"
done
cp "$SRC/config_repo/README.md" "$OUT/README.md"
echo "Configuration repository written to $OUT"
