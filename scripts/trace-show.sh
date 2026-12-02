#!/usr/bin/env bash
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "uso: scripts/trace-show.sh <session_id|user_id> [intervalo, ex. 2h]" >&2
  exit 1
fi

id="$1"
since="${2:-2h}"

if ! [[ "$id" =~ ^[0-9a-fA-F-]{36}$ ]]; then
  echo "id inválido" >&2
  exit 1
fi
if ! [[ "$since" =~ ^[0-9]+[hd]$ ]]; then
  echo "intervalo inválido (use 2h, 1d)" >&2
  exit 1
fi

unit="hours"
[[ "$since" == *d ]] && unit="days"
amount="${since%[hd]}"

supabase db query --linked "
select occurred_at, kind, name, level, duration_ms, payload, error
  from public.app_traces
 where (session_id = '$id' or user_id = '$id')
   and occurred_at > now() - interval '$amount $unit'
 order by occurred_at
 limit 2000;"
