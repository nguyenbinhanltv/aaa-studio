#!/bin/sh
# Runs a program of the Studio's image once in the cluster and shows what it says; it ends as the program does.
#   sh k8s/run.sh <account> '<command>'
# The program is signed in to PostgreSQL as the owner of the tables, has the key of the accounts' files, and finds the volume
# of the store in folders at /data. AAA_FROM_URL is a database restored beside the real one (k8s/data-beside), if there is one.
#   IMAGE   default: the one the Studio runs
set -eu
CONTEXT="${KUBE_CONTEXT:-alandev}"
k() { kubectl --context "$CONTEXT" -n aaa-studio "$@"; }
[ $# -eq 2 ] || { sed -n '2,3s/^# *//p' "$0" >&2; exit 2; }
image="${IMAGE:-$(k get deployment studio -o 'jsonpath={.spec.template.spec.containers[?(@.name=="studio")].image}')}"
job=$(k create -o name -f - <<YAML
apiVersion: batch/v1
kind: Job
metadata: { generateName: studio-run-, namespace: aaa-studio }
spec:
  backoffLimit: 0
  ttlSecondsAfterFinished: 86400
  template:
    metadata: { labels: { database: "yes", files: "yes" } }
    spec:
      restartPolicy: Never
      automountServiceAccountToken: false
      enableServiceLinks: false
      securityContext: { runAsNonRoot: true, runAsUser: 10001, runAsGroup: 10001, fsGroup: 10001, fsGroupChangePolicy: OnRootMismatch, seccompProfile: { type: RuntimeDefault } }
      containers:
        - name: run
          image: $image
          command: [sh, -c, "echo $(printf '%s' "$2" | base64 | tr -d '\n') | base64 -d > /tmp/run && exec sh /tmp/run"]
          env:
            - { name: AAA_ACCOUNT, value: "$1" }
            - { name: AAA_DATABASE_URL, valueFrom: { secretKeyRef: { name: studio-db-app, key: uri } } }
            - { name: AAA_FROM_URL, valueFrom: { secretKeyRef: { name: studio-db-before-app, key: uri, optional: true } } }
            - { name: AAA_S3_ENDPOINT, value: "http://seaweedfs.seaweedfs:8333" }
            - { name: AAA_S3_BUCKET, value: studio-files }
            - { name: AAA_S3_KEY, valueFrom: { secretKeyRef: { name: studio-files-s3, key: access-key } } }
            - { name: AAA_S3_SECRET, valueFrom: { secretKeyRef: { name: studio-files-s3, key: secret-key } } }
          resources: { requests: { cpu: 100m, memory: 256Mi }, limits: { memory: 1Gi } }
          securityContext: { allowPrivilegeEscalation: false, readOnlyRootFilesystem: true, capabilities: { drop: [ALL] } }
          volumeMounts: [{ name: data, mountPath: /data }, { name: tmp, mountPath: /tmp }]
      volumes:
        - { name: data, persistentVolumeClaim: { claimName: studio-data } }
        - { name: tmp, emptyDir: {} }
YAML
)
state() { k get "$job" -o "jsonpath={.status.conditions[?(@.type==\"$1\")].status}"; }
while [ -z "$(state Complete)$(state Failed)" ]; do sleep 2; done
k logs "$job" --tail=-1
[ "$(state Complete)" = True ]
