#!/usr/bin/env bash
# Nightly vector refresh pipeline – run from cron between 02:00-07:00
#
# Requires env vars DB_URL and REDIS_URL to be set in the cron context
set -euo pipefail

cd "$(dirname "$0")"

python recalc_ingredient_vectors.py "$DB_URL"
python recalc_item_vectors.py "$DB_URL"
python recalc_user_vectors.py "$DB_URL"
python rebuild_recommendations.py "$DB_URL" "$REDIS_URL" 