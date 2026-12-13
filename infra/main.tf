# Everything Cloud Run needs before the services: APIs, image registry, the API key secret,
# and one service account per component with only the permissions it uses.

locals {
  registry = "${var.region}-docker.pkg.dev/${var.project_id}/${google_artifact_registry_repository.images.repository_id}"
}

resource "google_project_service" "apis" {
  for_each = toset([
    "artifactregistry.googleapis.com",
    "cloudbuild.googleapis.com",
    "iam.googleapis.com",
    "run.googleapis.com",
    "secretmanager.googleapis.com",
    "sqladmin.googleapis.com",
  ])

  service            = each.value
  disable_on_destroy = false
}

resource "google_artifact_registry_repository" "images" {
  location      = var.region
  repository_id = var.name
  format        = "DOCKER"
  description   = "PokeBattle container images"

  # Keep the 10 most recent versions of each image, delete the others after 30 days
  cleanup_policies {
    id     = "keep-recent"
    action = "KEEP"
    most_recent_versions {
      keep_count = 10
    }
  }
  cleanup_policies {
    id     = "delete-old"
    action = "DELETE"
    condition {
      older_than = "2592000s"
    }
  }

  depends_on = [google_project_service.apis]
}

# The secret only: its value is added with gcloud (see deploy.sh), so it never lands in the Terraform state
resource "google_secret_manager_secret" "virtualbrain_api_key" {
  secret_id = "${var.name}-virtualbrain-api-key"

  replication {
    auto {}
  }

  depends_on = [google_project_service.apis]
}

/* ----------------------------- Service accounts ---------------------------- */

resource "google_service_account" "api" {
  account_id   = "${var.name}-api"
  display_name = "PokeBattle API (Cloud Run)"
}

resource "google_service_account" "web" {
  account_id   = "${var.name}-web"
  display_name = "PokeBattle web app (Cloud Run)"
}

resource "google_service_account" "importer" {
  account_id   = "${var.name}-importer"
  display_name = "PokeBattle Pokédex import job (Cloud Run Job)"
}

resource "google_service_account" "builder" {
  account_id   = "${var.name}-builder"
  display_name = "PokeBattle image builds (Cloud Build)"
}

# The API reads the key, and nothing else
resource "google_secret_manager_secret_iam_member" "api_reads_key" {
  secret_id = google_secret_manager_secret.virtualbrain_api_key.id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${google_service_account.api.email}"
}

# The API and the import job connect to Cloud SQL, with the connection URL from Secret Manager
resource "google_project_iam_member" "sql_clients" {
  for_each = {
    api      = google_service_account.api.email
    importer = google_service_account.importer.email
  }

  project = var.project_id
  role    = "roles/cloudsql.client"
  member  = "serviceAccount:${each.value}"
}

resource "google_secret_manager_secret_iam_member" "database_url_readers" {
  for_each = {
    api      = google_service_account.api.email
    importer = google_service_account.importer.email
  }

  secret_id = google_secret_manager_secret.database_url.id
  role      = "roles/secretmanager.secretAccessor"
  member    = "serviceAccount:${each.value}"
}

# The builder pushes images, reads the uploaded sources and writes build logs
resource "google_artifact_registry_repository_iam_member" "builder_pushes" {
  location   = google_artifact_registry_repository.images.location
  repository = google_artifact_registry_repository.images.name
  role       = "roles/artifactregistry.writer"
  member     = "serviceAccount:${google_service_account.builder.email}"
}

resource "google_project_iam_member" "builder_logs" {
  project = var.project_id
  role    = "roles/logging.logWriter"
  member  = "serviceAccount:${google_service_account.builder.email}"
}

# Sources uploaded by `gcloud builds submit`, deleted after a week
resource "google_storage_bucket" "build_sources" {
  name                        = "${var.project_id}-${var.name}-build-sources"
  location                    = var.region
  uniform_bucket_level_access = true
  force_destroy               = true

  lifecycle_rule {
    condition {
      age = 7
    }
    action {
      type = "Delete"
    }
  }
}

resource "google_storage_bucket_iam_member" "builder_reads_sources" {
  bucket = google_storage_bucket.build_sources.name
  role   = "roles/storage.objectViewer"
  member = "serviceAccount:${google_service_account.builder.email}"
}
