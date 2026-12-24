#!/bin/sh
# Makes or replaces the Secret `studio-payos`: with it the hosted Studio sells Premium (docs/operations/hosted.md#payment). Run it
# yourself: sh k8s/accounts/payos.sh
# It asks for the three keys of your payment channel at payOS (my.payos.vn > your channel). What you type for the last two does
# not show, and no value is printed, saved in a file or kept in the shell's history.
set -eu
CONTEXT="${KUBE_CONTEXT:-alandev}"
k() { kubectl --context "$CONTEXT" -n aaa-studio "$@"; }
b64() { printf %s "$1" | base64 | tr -d '\n'; }
trap 'stty echo 2>/dev/null || true' EXIT
hidden() {
  printf '%s (hidden): ' "$1" >&2
  [ -t 0 ] && stty -echo
  read -r value
  [ -t 0 ] && stty echo
  printf '\n' >&2
}

k get secret studio-people >/dev/null || { echo 'Nothing changed: there are no accounts yet (k8s/accounts/secrets.sh).' >&2; exit 1; }
printf 'payOS, Client ID: ' >&2; read -r client
hidden 'payOS, API Key'; key=$value
hidden 'payOS, Checksum Key'; checksum=$value
[ -n "$client" ] && [ -n "$key" ] && [ -n "$checksum" ] || { echo 'Nothing changed: all three are needed.' >&2; exit 1; }
# The values go through standard input, never through the list of running programs.
{
  printf 'apiVersion: v1\nkind: Secret\nmetadata: { name: studio-payos, namespace: aaa-studio }\ntype: Opaque\ndata:\n'
  printf '  AAA_PAYOS_CLIENT: %s\n  AAA_PAYOS_KEY: %s\n  AAA_PAYOS_CHECKSUM: %s\n' "$(b64 "$client")" "$(b64 "$key")" "$(b64 "$checksum")"
} | k apply -f - >&2
if k get deployment studio -o yaml 2>/dev/null | grep -q 'name: studio-payos'; then k rollout restart deployment/studio >&2; fi
