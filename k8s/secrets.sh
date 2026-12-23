#!/bin/sh
# Makes or replaces the Secret `studio-login` on the cluster. Run it yourself: sh k8s/secrets.sh
# It asks for the two values of your app on GitHub (Settings > Developer settings). An OAuth App works as it is; a GitHub App
# also needs Account permissions > Email addresses > Read-only, or every sign-in ends in an error 500. What you type for the
# client secret does not show, and neither value is printed, saved in a file or kept in the shell's history. The key of the
# session cookie is made here, new each time: replacing the Secret signs everyone out.
set -eu
CONTEXT="${KUBE_CONTEXT:-alandev}"
k() { kubectl --context "$CONTEXT" -n aaa-studio "$@"; }
trap 'stty echo 2>/dev/null || true' EXIT

k get namespace aaa-studio >/dev/null
printf 'Client ID: ' >&2
read -r id
stty -echo
printf 'Client secret (hidden): ' >&2
read -r secret
stty echo
printf '\n' >&2
[ -n "$id" ] && [ -n "$secret" ] || { echo 'Nothing changed: both values are needed.' >&2; exit 1; }
echo "Client secret received, ${#secret} characters." >&2

# The values go through standard input, never through the list of running programs.
b64() { printf %s "$1" | base64 | tr -d '\n'; }
cookie=$(openssl rand -base64 32 | tr -- '+/' '-_' | tr -d '\n')
k apply -f - <<YAML
apiVersion: v1
kind: Secret
metadata: { name: studio-login, namespace: aaa-studio }
type: Opaque
data:
  client-id: $(b64 "$id")
  client-secret: $(b64 "$secret")
  cookie-secret: $(b64 "$cookie")
YAML
if k get deployment studio >/dev/null 2>&1; then k rollout restart deployment/studio; fi
