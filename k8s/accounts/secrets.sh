#!/bin/sh
# Makes or replaces the Secret `studio-people`: how people sign in to the hosted Studio. Run it yourself: sh k8s/accounts/secrets.sh
# It asks for the values of your apps at Google and GitHub (docs/operations/hosted.md#accounts says where to make them); leave a
# pair empty to do without it. What you type for a secret does not show, and no value is printed, saved in a file or kept in the
# shell's history. The key of the cookies is made here once and then stays, so nobody is signed out by running this again.
set -eu
CONTEXT="${KUBE_CONTEXT:-alandev}"
k() { kubectl --context "$CONTEXT" -n aaa-studio "$@"; }
b64() { printf %s "$1" | base64 | tr -d '\n'; }
trap 'stty echo 2>/dev/null || true' EXIT
shown() { printf '%s: ' "$1" >&2; read -r value; }
hidden() {
  printf '%s (hidden): ' "$1" >&2
  [ -t 0 ] && stty -echo
  read -r value
  [ -t 0 ] && stty echo
  printf '\n' >&2
}

k get namespace aaa-studio >/dev/null
shown 'Google, client ID'; google=$value; google_secret=
[ -z "$google" ] || { hidden 'Google, client secret'; google_secret=$value; }
shown 'GitHub, client ID'; github=$value; github_secret=
[ -z "$github" ] || { hidden 'GitHub, client secret'; github_secret=$value; }
shown 'E-mail address for the page about personal data, for everybody to read'; contact=$value
[ -n "$google$github" ] || { echo 'Nothing changed: one of the two is needed.' >&2; exit 1; }
[ -z "$google" ] || [ -n "$google_secret" ] || { echo 'Nothing changed: the secret of Google is missing.' >&2; exit 1; }
[ -z "$github" ] || [ -n "$github_secret" ] || { echo 'Nothing changed: the secret of GitHub is missing.' >&2; exit 1; }
case "$contact" in ?*@?*) ;; *) echo 'Nothing changed: that is not an e-mail address.' >&2; exit 1 ;; esac

cookies=$(k get secret studio-people -o 'jsonpath={.data.AAA_AUTH_SECRET}' 2>/dev/null || true)
[ -n "$cookies" ] || cookies=$(b64 "$(openssl rand -hex 32)")
# The values go through standard input, never through the list of running programs.
{
  printf 'apiVersion: v1\nkind: Secret\nmetadata: { name: studio-people, namespace: aaa-studio }\ntype: Opaque\ndata:\n'
  printf '  AAA_AUTH_SECRET: %s\n  AAA_CONTACT: %s\n' "$cookies" "$(b64 "$contact")"
  [ -z "$google" ] || printf '  AAA_GOOGLE_ID: %s\n  AAA_GOOGLE_SECRET: %s\n' "$(b64 "$google")" "$(b64 "$google_secret")"
  [ -z "$github" ] || printf '  AAA_GITHUB_ID: %s\n  AAA_GITHUB_SECRET: %s\n' "$(b64 "$github")" "$(b64 "$github_secret")"
} | k apply -f - >&2
# A Studio that has accounts already reads them when it starts.
if k get deployment studio -o yaml 2>/dev/null | grep -q 'name: studio-people'; then k rollout restart deployment/studio >&2; fi
