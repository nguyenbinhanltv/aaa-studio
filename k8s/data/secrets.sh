#!/bin/sh
# Makes the Secrets of the data services (docs/operations/hosted-data.md). Run it yourself, after the namespaces are there:
#   sh k8s/data/secrets.sh          the keys and passwords the programs use among themselves, made here and shown nowhere;
#                                   a Secret that is there already stays as it is
#   sh k8s/data/secrets.sh alarm    where the alarm goes: asks for the token of your Telegram bot and the number of the chat
# Nothing is printed, saved in a file or kept in the shell's history.
set -eu
CONTEXT="${KUBE_CONTEXT:-alandev}"
k() { kubectl --context "$CONTEXT" "$@"; }
b64() { printf %s "$1" | base64 | tr -d '\n'; }
new() { openssl rand -hex "$1"; }
there() { k -n "$1" get secret "$2" -o name >/dev/null 2>&1; }
trap 'stty echo 2>/dev/null || true' EXIT

if [ "${1:-}" = alarm ]; then
  k get namespace studio-monitoring >/dev/null
  [ -t 0 ] && stty -echo
  printf 'Token of the Telegram bot (hidden): ' >&2
  read -r token
  [ -t 0 ] && stty echo
  printf '\nNumber of the chat: ' >&2
  read -r chat
  printf '%s' "$token" | grep -Eq '^[0-9]+:[A-Za-z0-9_-]+$' && printf '%s' "$chat" | grep -Eq '^-?[0-9]+$' || { echo 'Nothing changed: that is not a token and a number.' >&2; exit 1; }
  config="route: { receiver: user, group_by: [alertname], group_wait: 30s, group_interval: 10m, repeat_interval: 12h }
receivers:
  - name: user
    telegram_configs:
      - { bot_token: '$token', chat_id: $chat, parse_mode: '', message: '{{ .Status | toUpper }}{{ range .Alerts }}
{{ .Annotations.summary }}{{ end }}' }
"
  # Values go through standard input, never through the list of running programs.
  k apply -f - >&2 <<YAML
apiVersion: v1
kind: Secret
metadata: { name: alertmanager, namespace: studio-monitoring }
type: Opaque
data: { alertmanager.yml: $(b64 "$config") }
YAML
  if k -n studio-monitoring get deployment alertmanager >/dev/null 2>&1; then k -n studio-monitoring rollout restart deployment/alertmanager >&2; fi
  exit 0
fi

k get namespace seaweedfs aaa-studio studio-monitoring >/dev/null
# SeaweedFS knows its keys from one file, and each program has its own of them: all four are made together or not at all.
if there seaweedfs seaweedfs-s3; then echo 'The keys of SeaweedFS are there already.' >&2; else
  admin=$(new 10) admin_secret=$(new 32) files=$(new 10) files_secret=$(new 32) wal=$(new 10) wal_secret=$(new 32) copies=$(new 10) copies_secret=$(new 32)
  json="{\"identities\":[
{\"name\":\"keeper\",\"credentials\":[{\"accessKey\":\"$admin\",\"secretKey\":\"$admin_secret\"}],\"actions\":[\"Admin\",\"Read\",\"Write\",\"List\",\"Tagging\"]},
{\"name\":\"studio\",\"credentials\":[{\"accessKey\":\"$files\",\"secretKey\":\"$files_secret\"}],\"actions\":[\"Read:studio-files\",\"Write:studio-files\",\"List:studio-files\"]},
{\"name\":\"postgres\",\"credentials\":[{\"accessKey\":\"$wal\",\"secretKey\":\"$wal_secret\"}],\"actions\":[\"Read:studio-postgres\",\"Write:studio-postgres\",\"List:studio-postgres\"]},
{\"name\":\"copies\",\"credentials\":[{\"accessKey\":\"$copies\",\"secretKey\":\"$copies_secret\"}],\"actions\":[\"Read:studio-files\",\"List:studio-files\"]}]}"
  pair() { # namespace, name, key, secret
    printf -- '---\napiVersion: v1\nkind: Secret\nmetadata: { name: %s, namespace: %s }\ntype: Opaque\ndata: { access-key: %s, secret-key: %s }\n' "$2" "$1" "$(b64 "$3")" "$(b64 "$4")"
  }
  {
    pair aaa-studio studio-files-s3 "$files" "$files_secret"
    pair aaa-studio studio-postgres-s3 "$wal" "$wal_secret"
    pair aaa-studio studio-copies-s3 "$copies" "$copies_secret"
    # Last: only when the others are in does this run count as done.
    pair seaweedfs seaweedfs-s3 "$admin" "$admin_secret" | sed "s|^data: { |&s3.json: $(b64 "$json"), |"
  } | k apply -f - >&2
fi
password() { # Secret, role
  if there aaa-studio "$1"; then echo "The password of $2 is there already." >&2; else
    k apply -f - >&2 <<YAML
apiVersion: v1
kind: Secret
metadata: { name: $1, namespace: aaa-studio, labels: { cnpg.io/reload: "true" } }
type: kubernetes.io/basic-auth
data: { username: $(b64 "$2"), password: $(b64 "$(new 32)") }
YAML
  fi
}
password studio-db-studio studio_app
password studio-db-copies studio_copies
# Without the user's own, Alertmanager still starts, and shows the alarms only to who asks it.
there studio-monitoring alertmanager || k apply -f - >&2 <<YAML
apiVersion: v1
kind: Secret
metadata: { name: alertmanager, namespace: studio-monitoring }
type: Opaque
data: { alertmanager.yml: $(b64 'route: { receiver: nobody }
receivers: [{ name: nobody }]
') }
YAML
