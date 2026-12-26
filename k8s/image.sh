#!/bin/sh
# The two keys with which the cluster fetches a version of the Studio. Both only read. Run it yourself:
#   sh k8s/image.sh                 asks for a token of GitHub, and makes a key for Argo CD
#   sh k8s/image.sh try <image>     fetches one image in a pod of its own; the Studio is left alone
# The token: GitHub > Settings > Developer settings > Personal access tokens (classic), with `read:packages` and nothing
# else. It does not show while you type, and it is not printed, saved in a file or kept in the shell's history.
# Argo CD's key is made here. Its secret half goes to the cluster only; the other half is printed, for the private repository.
set -eu
CONTEXT="${KUBE_CONTEXT:-alandev}"
OWNER=nguyenbinhanltv REPO=nguyenbinhanltv/aaa-studio-demo-assets
k() { kubectl --context "$CONTEXT" "$@"; }
b64() { base64 | tr -d '\n'; }

if [ "${1:-}" = try ] && [ $# -eq 2 ]; then
  pod=studio-image-try
  k -n aaa-studio delete pod "$pod" --ignore-not-found >/dev/null
  k -n aaa-studio apply -f - >/dev/null <<YAML
apiVersion: v1
kind: Pod
metadata: { name: $pod, namespace: aaa-studio }
spec:
  restartPolicy: Never
  automountServiceAccountToken: false
  imagePullSecrets: [{ name: studio-image }]
  securityContext: { runAsNonRoot: true, runAsUser: 10001, runAsGroup: 10001, seccompProfile: { type: RuntimeDefault } }
  containers:
    - name: try
      image: $2
      command: [node, -p, "'fetched'"]
      resources: { requests: { cpu: 10m, memory: 32Mi }, limits: { memory: 128Mi } }
      securityContext: { allowPrivilegeEscalation: false, readOnlyRootFilesystem: true, capabilities: { drop: [ALL] } }
YAML
  if k -n aaa-studio wait --for='jsonpath={.status.phase}=Succeeded' "pod/$pod" --timeout=300s >/dev/null 2>&1; then
    k -n aaa-studio logs "$pod"
    k -n aaa-studio delete pod "$pod" >/dev/null
    exit 0
  fi
  k -n aaa-studio get events --field-selector "involvedObject.name=$pod" -o 'jsonpath={range .items[*]}{.message}{"\n"}{end}' >&2
  k -n aaa-studio delete pod "$pod" >/dev/null
  echo "NOT fetched: $2" >&2
  exit 1
fi
[ $# -eq 0 ] || { sed -n '2,4s/^# *//p' "$0" >&2; exit 2; }

k get namespace aaa-studio argocd >/dev/null
work=$(mktemp -d)
trap 'stty echo 2>/dev/null || true; rm -rf "$work"' EXIT
stty -echo 2>/dev/null || true
printf 'Token with read:packages (hidden, empty: keep the one that is there): ' >&2
read -r token
stty echo 2>/dev/null || true
printf '\n' >&2
if [ -n "$token" ]; then
  auth=$(printf '%s:%s' "$OWNER" "$token" | b64)
  config=$(printf '{"auths":{"ghcr.io":{"auth":"%s"}}}' "$auth" | b64)
  k apply -f - <<YAML
apiVersion: v1
kind: Secret
metadata: { name: studio-image, namespace: aaa-studio }
type: kubernetes.io/dockerconfigjson
data: { .dockerconfigjson: $config }
YAML
fi

if k -n argocd get secret studio-source >/dev/null 2>&1; then
  echo 'Argo CD has its key already. To make another one, delete the Secret studio-source in argocd first.' >&2
  exit 0
fi
ssh-keygen -q -t ed25519 -N '' -C 'argo cd, reads only' -f "$work/key"
k apply -f - <<YAML
apiVersion: v1
kind: Secret
metadata:
  name: studio-source
  namespace: argocd
  labels: { argocd.argoproj.io/secret-type: repository }
data:
  type: $(printf git | b64)
  url: $(printf 'git@github.com:%s.git' "$REPO" | b64)
  sshPrivateKey: $(b64 < "$work/key")
YAML
cat >&2 <<TEXT

Give this half to the private repository, without "Allow write access":
  https://github.com/$REPO/settings/keys/new

TEXT
cat "$work/key.pub"
