#!/bin/sh
# Makes or replaces the Secret `studio-mirror`: where the nightly copy of everything goes. Run it yourself: sh k8s/mirror/secrets.sh
# It asks for a bucket on Cloudflare R2 and a token for that bucket alone (docs/operations/hosted-data.md#the-copy-of-everything-on-r2).
# The copies are encrypted for the key made with tools/data-copies.mjs; only its public half goes to the cluster. No value is
# printed, saved in a file or kept in the shell's history.
set -eu
CONTEXT="${KUBE_CONTEXT:-alandev}"
k() { kubectl --context "$CONTEXT" -n aaa-studio "$@"; }
b64() { printf %s "$1" | base64 | tr -d '\n'; }
trap 'stty echo 2>/dev/null || true' EXIT
recipient=$(cat "${AAA_DATA_COPIES:-$HOME/AAAStudio/data-copies}/recipient.txt" 2>/dev/null) || { echo 'There is no key yet: node tools/data-copies.mjs key <new file>' >&2; exit 1; }

k get namespace aaa-studio >/dev/null
printf 'Address of the S3 interface (https://<account>.r2.cloudflarestorage.com): ' >&2; read -r endpoint
printf 'Name of the bucket: ' >&2; read -r bucket
printf 'Access key ID: ' >&2; read -r key
printf 'Secret access key (hidden): ' >&2
[ -t 0 ] && stty -echo
read -r secret
[ -t 0 ] && stty echo
printf '\n' >&2
case "$endpoint" in https://?*) ;; *) [ -n "${ANY_ADDRESS:-}" ] || { echo 'Nothing changed: the address does not begin with https://' >&2; exit 1; } ;; esac
[ -n "$bucket" ] && [ -n "$key" ] && [ -n "$secret" ] || { echo 'Nothing changed: all four are needed.' >&2; exit 1; }
k apply -f - >&2 <<YAML
apiVersion: v1
kind: Secret
metadata: { name: studio-mirror, namespace: aaa-studio }
type: Opaque
data:
  AAA_COPIES_ENDPOINT: $(b64 "$endpoint")
  AAA_COPIES_BUCKET: $(b64 "$bucket")
  AAA_COPIES_KEY: $(b64 "$key")
  AAA_COPIES_SECRET: $(b64 "$secret")
  AAA_COPIES_RECIPIENT: $(b64 "$recipient")
YAML
