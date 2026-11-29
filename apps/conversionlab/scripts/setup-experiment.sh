#!/usr/bin/env bash
# Creates the flag, variation, metric and experiment (steps 4-6 of the official guide).
# Prereqs: flagsmith CLI v2+, `flagsmith login` (or FLAGSMITH_API_KEY=<master API key>), `flagsmith init --project <p> --environment <env key>`,
# jq, and a warehouse connected to the environment. Fails loudly instead of guessing.
# Usage: ENV_KEY=<client-side env key> scripts/setup-experiment.sh [create | start <experiment id>]
set -euo pipefail
: "${ENV_KEY:?Set ENV_KEY to the client-side environment key}"
FLAG=${EXPERIMENT_FLAG:-hero_variation}; EVENT=cta_click
need() { [[ -n "$1" && "$1" != "null" ]] || { echo "ERROR: could not read $2 from Flagsmith's response. Aborting; not guessing." >&2; exit 1; }; }

if [[ "${1:-create}" == "start" ]]; then
  flagsmith api "api/v1/environments/$ENV_KEY/experiments/${2:?experiment id}/start/" -X POST --jq '.status'; exit
fi

W=$(flagsmith api "api/v1/environments/$ENV_KEY/warehouse-connections/" --jq 'length')
[[ "$W" =~ ^[0-9]+$ ]] || { echo "ERROR: could not list warehouse connections (see the CLI error above). Not assuming anything." >&2; exit 1; }
[[ "$W" -gt 0 ]] || { echo "No warehouse connected: https://docs.flagsmith.com/experimentation/connect-a-warehouse" >&2; exit 1; }

flagsmith feature create "$FLAG" --value control --enabled
flagsmith feature variant add "$FLAG" --value benefit --key benefit --weight 0   # every variation needs a key
FEATURE=$(flagsmith feature get "$FLAG" --json)
FLAG_ID=$(jq -r '.id' <<<"$FEATURE");                         need "$FLAG_ID" "flag id"
VAR_ID=$(jq -r '.multivariate_options[0].id' <<<"$FEATURE");  need "$VAR_ID" "variation id"

METRIC_ID=$(jq -n --arg ev "$EVENT" \
  '{name:"CTA click",aggregation:"occurrence",direction:"up",definition:{version:1,event:$ev}}' \
  | flagsmith api "api/v1/environments/$ENV_KEY/experiment-metrics/" -X POST --input - --jq '.id')
need "$METRIC_ID" "metric id"

EXP_ID=$(jq -n --argjson f "$FLAG_ID" --argjson m "$METRIC_ID" --argjson v "$VAR_ID" \
  '{feature:$f,name:"Hero headline test",hypothesis:"A benefit-led headline and CTA increases CTA clicks.",
    metrics:[{metric:$m,expected_direction:"increase"}],
    experiment_rollout:{enabled:true,rollout_percentage:100,
      feature_state_value:{type:"string",value:"control"},
      multivariate_feature_state_values:[{multivariate_feature_option:$v,percentage_allocation:50}]}}' \
  | flagsmith api "api/v1/environments/$ENV_KEY/experiments/" -X POST --input - --jq '.id')
need "$EXP_ID" "experiment id"
echo "Experiment created (NOT started). Add FLAGSMITH_EXPERIMENT_ID=$EXP_ID to .env, deploy the instrumented app, then run: scripts/setup-experiment.sh start $EXP_ID"
