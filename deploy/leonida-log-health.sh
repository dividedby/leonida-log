#!/usr/bin/env bash
# Polls the app's /api/health and alerts once per outage. Installed by the owner as
# /usr/local/sbin/leonida-log-health (root:root 0755; deploy/install-host.sh does it) and run by
# leonida-log-health.service, which leonida-log-health.timer starts every 2 minutes.
#
# One failed check is a restart or a blip; the 3rd in a row (about 6 minutes down) is an outage.
#
# What counts:
#   - the check is one `curl -fsS --max-time 10` to http://127.0.0.1:<LEONIDA_PORT>/api/health. Anything but a 2xx
#     fails it (a refused connection, a timeout, the route's own 503); the body is not read.
#   - success: the count goes back to 0. If it was above 0, "recovered after N failed checks" goes to the journal;
#     no Discord message (the host-alert@ template's wording is the infra repo's and would read as another failure).
#   - failure: the count goes up by one, and exactly at 3 the alert starts (the same host-alert@ instance form the
#     feed poll uses). 4, 5, ... stay quiet until a success resets the count, so a new outage alerts again.
#   - failure while a deploy or the weekly scrape holds apply.lock: not counted, not reset, no alert. A deploy
#     restarts the app on purpose, and the deploy script judges its own health. The lock is only tried (flock -n)
#     and let go at once, never waited for. Known blind spot: the weekly scrape holds the lock for up to 45
#     minutes, so a crash in that window is not counted until the lock is free.
#   - success while the lock is held still resets the count.
#
# The count lives in STATE_DIR (root-owned /var/lib/leonida-log-deploy) in health-failures; absent means 0, and a
# corrupt file is read as 0. The script always exits 0 so the unit never fails (no OnFailure= storm). Problems go
# to stderr (the journal).
#
# STATE_DIR, SYSTEMCTL, CURL, ENV_FILE, HEALTH_URL and ALERT_AT exist so tests can point the script at stubs.
set -euo pipefail

STATE_DIR=${STATE_DIR:-/var/lib/leonida-log-deploy}
SYSTEMCTL=${SYSTEMCTL:-systemctl}
CURL=${CURL:-curl}
ENV_FILE=${ENV_FILE:-/etc/leonida-log/compose.env}
ALERT_AT=${ALERT_AT:-3}
UNIT=leonida-log-health.service
COUNT_FILE=$STATE_DIR/health-failures

# Same lookup as leonida-log-apply.sh; a bad value falls back to the default rather than ending the check.
health_url() {
  [[ -z ${HEALTH_URL:-} ]] || {
    echo "$HEALTH_URL"
    return 0
  }
  local port
  port=$(sed -n 's/^LEONIDA_PORT=//p' "$ENV_FILE" 2>/dev/null | tail -n1 || true)
  port=${port//[\"\']/}
  port=${port:-5100}
  if ! [[ $port =~ ^[0-9]{1,5}$ ]]; then
    echo "health: ERROR: LEONIDA_PORT in $ENV_FILE is not a port number; using 5100" >&2
    port=5100
  fi
  echo "http://127.0.0.1:$port/api/health"
}

# Succeeds when a deploy or scrape holds the lock. Opened and tried in a subshell so the lock is let go on return.
lock_held() {
  (
    exec 9>"$STATE_DIR/apply.lock" || exit 1
    ! flock -n 9
  ) 2>/dev/null
}

read_count() {
  local count=0
  if [[ -r $COUNT_FILE ]]; then
    read -r count <"$COUNT_FILE" || true
  fi
  [[ $count =~ ^[0-9]{1,9}$ ]] || count=0
  echo "$((10#$count))"
}

record() {
  local url count tmp
  url=$(health_url)

  if "$CURL" -fsS --max-time 10 -o /dev/null "$url"; then
    count=$(read_count)
    rm -f "$COUNT_FILE"
    if ((count > 0)); then
      echo "health: recovered after $count failed checks"
    fi
    return 0
  fi

  [[ -d $STATE_DIR ]] || {
    echo "health: ERROR: no state folder at $STATE_DIR; failure not counted" >&2
    return 0
  }
  if lock_held; then
    echo "health: check failed while a deploy or scrape holds the lock; not counted"
    return 0
  fi

  count=$(($(read_count) + 1))

  # Checked by hand: `record ||` below turns off set -e in here.
  if ! tmp=$(mktemp "$STATE_DIR/.health-failures.XXXXXX") || ! echo "$count" >"$tmp" || ! mv -f "$tmp" "$COUNT_FILE"; then
    [[ -z ${tmp:-} ]] || rm -f "$tmp"
    echo "health: ERROR: could not save the failure count ($count) in $COUNT_FILE" >&2
  fi
  echo "health: check failed ($count in a row)"

  if ((count == ALERT_AT)); then
    "$SYSTEMCTL" start --no-block "host-alert@attention:$UNIT.service" ||
      echo "health: ERROR: could not start the alert for $count failed checks in a row" >&2
  fi
}

record || echo "health: ERROR: could not record the check result" >&2
exit 0
