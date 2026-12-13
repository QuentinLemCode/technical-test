#!/usr/bin/env bash
# Deploys PokeBattle to Cloud Run.
#
#   infra/deploy.sh <project-id> [region]
#
# Needs: terraform, gcloud logged in (`gcloud auth login` and `gcloud auth application-default login`),
# and a project with billing enabled. The first run asks for the VirtualBrain API key, unless
# VIRTUALBRAIN_API_KEY is set. It is stored in Secret Manager, never in Terraform or in the repo.
set -euo pipefail

PROJECT_ID="${1:?Usage: infra/deploy.sh <project-id> [region]}"
REGION="${2:-europe-west1}"
cd "$(dirname "$0")"

# Image tag: the commit, plus a timestamp when there are uncommitted changes
TAG="$(git rev-parse --short HEAD)"
[ -z "$(git status --porcelain)" ] || TAG="$TAG-dirty-$(date +%s)"

VARS=(-var "project_id=$PROJECT_ID" -var "region=$REGION" -var "image_tag=$TAG")
output() { terraform output -raw "$1"; }

# Fail early with a clear message: the project ID (not its display name) must exist, be active and billed
STATE="$(gcloud projects describe "$PROJECT_ID" --format='value(lifecycleState)' 2>/dev/null || true)"
if [ "$STATE" != "ACTIVE" ]; then
  echo "✗ Project '$PROJECT_ID' is ${STATE:-not found or not accessible}. Pass the project ID, not its name:" >&2
  gcloud projects list --format='table(projectId,name)' >&2
  exit 1
fi
if [ "$(gcloud billing projects describe "$PROJECT_ID" --format='value(billingEnabled)')" != "True" ]; then
  echo "✗ Billing is not enabled on '$PROJECT_ID': gcloud billing projects link $PROJECT_ID --billing-account=…" >&2
  exit 1
fi

echo "→ 1/5 Bootstrap: APIs, registry, secret, build service account"
terraform init -input=false >/dev/null
terraform apply -input=false -auto-approve "${VARS[@]}" \
  -target=google_artifact_registry_repository_iam_member.builder_pushes \
  -target=google_project_iam_member.builder_logs \
  -target=google_storage_bucket_iam_member.builder_reads_sources \
  -target=google_secret_manager_secret_iam_member.api_reads_key

echo "→ 2/5 VirtualBrain API key"
SECRET="$(output api_key_secret)"
if [ -n "$(gcloud secrets versions list "$SECRET" --project "$PROJECT_ID" --filter=state:enabled --limit=1 --format='value(name)')" ]; then
  echo "  already in Secret Manager"
else
  if [ -z "${VIRTUALBRAIN_API_KEY:-}" ]; then
    read -rsp "  VirtualBrain API key (input hidden): " VIRTUALBRAIN_API_KEY
    echo
  fi
  printf '%s' "$VIRTUALBRAIN_API_KEY" | gcloud secrets versions add "$SECRET" --project "$PROJECT_ID" --data-file=- >/dev/null
  echo "  stored in Secret Manager"
fi

echo "→ 3/5 Build the images with Cloud Build (tag $TAG)"
gcloud builds submit .. \
  --project "$PROJECT_ID" \
  --region "$REGION" \
  --config cloudbuild.yaml \
  --service-account "projects/$PROJECT_ID/serviceAccounts/$(output builder_service_account)" \
  --gcs-source-staging-dir "gs://$(output build_sources_bucket)/source" \
  --substitutions "_REGISTRY=$(output registry),_TAG=$TAG"

echo "→ 4/5 Deploy: Cloud SQL (about 10 minutes the first time), Cloud Run services and import job"
terraform apply -input=false -auto-approve "${VARS[@]}"

echo "→ 5/5 Import the Pokédex into Cloud SQL (only the missing Pokémon)"
gcloud run jobs execute "$(output import_job)" --project "$PROJECT_ID" --region "$REGION" --wait

echo
echo "✓ PokeBattle is live: $(output url)"
