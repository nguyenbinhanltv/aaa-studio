#!/bin/sh
# The day of the switch (docs/operations/hosted.md#the-day-of-the-switch). Run it yourself:
#   sh k8s/accounts/move.sh pause   Argo CD looks away, so the version with accounts can be made ready while the Studio is open
#   sh k8s/accounts/move.sh         closes the Studio, copies its store once more, moves the copy to the owner's account and
#                                   compares; only when all of it is the same the new version comes. If not, the old one opens again
#   sh k8s/accounts/move.sh back    the old version comes back, with its store as it was that day
# The volume with the old store is read, gets that one copy more, and is otherwise left alone.
#   MANIFEST   the new version's file; default: what the Deploy workflow wrote to the branch `deploy`
set -eu
CONTEXT="${KUBE_CONTEXT:-alandev}"
here=$(dirname "$0")
k() { kubectl --context "$CONTEXT" "$@"; }
stop() { echo "$1" >&2; exit 1; }
paused() { [ -z "$(k -n argocd get application aaa-studio -o 'jsonpath={.spec.syncPolicy.automated}')" ]; }

case "${1:-}" in
pause)
  k -n argocd patch application aaa-studio --type merge -p '{"spec":{"syncPolicy":{"automated":null}}}'
  exit 0 ;;
back)
  paused || stop 'First revert the last commit on the branch `deploy`; Argo CD then brings the old version back by itself.'
  k -n aaa-studio scale deployment/studio --replicas 1
  exit 0 ;;
'') ;;
*) sed -n '2,8s/^# *//p' "$0" >&2; exit 2 ;;
esac

# ---- Everything that has to be there, before anything is closed.
paused || stop 'Argo CD still looks after the Studio: sh k8s/accounts/move.sh pause'
for secret in studio-people studio-db-app studio-db-studio studio-files-s3; do
  k -n aaa-studio get secret "$secret" -o name >/dev/null || stop "The Secret $secret is missing."
done
[ "$(k -n aaa-studio get clusters.postgresql.cnpg.io studio-db -o 'jsonpath={.status.phase}')" = 'Cluster in healthy state' ] || stop 'The database is not healthy.'
if [ -n "${MANIFEST:-}" ]; then new=$(cat "$MANIFEST"); else git fetch -q origin deploy; new=$(git show FETCH_HEAD:aaa-studio.yaml); fi
printf '%s' "$new" | grep -q 'name: studio-people' || stop 'The version on the branch `deploy` has no accounts yet: turn them on in k8s/kustomization.yaml and run the Deploy workflow.'
IMAGE=$(printf '%s\n' "$new" | sed -n 's/^ *\(- \)\{0,1\}image: \(.*aaa-studio:.*\)$/\2/p' | head -1)
export IMAGE KUBE_CONTEXT="$CONTEXT"

# The owner's account gets its number once, so that this can be run again.
account=$(k -n aaa-studio get configmap studio-owner -o 'jsonpath={.data.account}' 2>/dev/null || true)
if [ -z "$account" ]; then
  account=$(uuidgen | tr '[:upper:]' '[:lower:]')
  k -n aaa-studio create configmap studio-owner --from-literal=account="$account" >/dev/null
fi

# ---- Closed from here on.
echo 'The Studio is closed now.' >&2
k -n aaa-studio scale deployment/studio --replicas 0 >/dev/null
k -n aaa-studio wait --for=delete pod -l app=studio --timeout=120s >/dev/null 2>&1 || true
if sh "$here/../run.sh" "$account" 'set -e
copy=/data/backups/$(date -u +%Y-%m-%dT%H-%M-%SZ)
mkdir -p /data/backups
AAA_HOME=/data/home node apps/api/backup.ts "$copy"
node apps/api/postgres.ts migrate
node apps/api/move.ts import "$copy" /data/private'; then
  k apply -f "$here/../argocd.yaml" >/dev/null
  cat >&2 <<TEXT

Everything is in the owner's account, and the same. Argo CD brings the new version now, in some minutes. Then

  kubectl --context $CONTEXT -n aaa-studio exec deploy/studio -c studio -- node apps/api/invite.ts "The owner" $account --owner

prints your own invitation, a link that works once. The account's number, also for the copies on the Mac: $account
TEXT
else
  k -n aaa-studio scale deployment/studio --replicas 1 >/dev/null
  stop 'NOT moved: what is wrong stands above. The old version is open again, and its store is as it was.'
fi
