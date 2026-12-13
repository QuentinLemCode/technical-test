# The two Cloud Run services and the import job. The browser only talks to `web`: nginx serves the app
# and forwards /api to `api` (one origin, so no CORS, and the LLM stream is not buffered).

locals {
  sql_volume = "cloudsql"
}

resource "google_cloud_run_v2_service" "api" {
  name                = "${var.name}-api"
  location            = var.region
  ingress             = "INGRESS_TRAFFIC_ALL"
  deletion_protection = false

  template {
    service_account = google_service_account.api.email
    # Chat and story answers are streamed for up to a couple of minutes
    timeout                          = "300s"
    max_instance_request_concurrency = 80

    scaling {
      min_instance_count = 0
      # Turn-based battles are kept in memory: every round must reach the instance that created it
      max_instance_count = var.api_max_instances
    }

    # Mounts the Cloud SQL socket in /cloudsql
    volumes {
      name = local.sql_volume
      cloud_sql_instance {
        instances = [google_sql_database_instance.main.connection_name]
      }
    }

    containers {
      image = "${local.registry}/api:${var.image_tag}"

      ports {
        container_port = 3001
      }

      volume_mounts {
        name       = local.sql_volume
        mount_path = "/cloudsql"
      }

      resources {
        limits = {
          cpu    = "1"
          memory = "512Mi"
        }
        cpu_idle          = true
        startup_cpu_boost = true
      }

      # Google front end → nginx → Google front end → API
      env {
        name  = "TRUST_PROXY"
        value = "3"
      }

      # The import job fills the database: the API only reads (and fetches a missing Pokémon on demand)
      env {
        name  = "IMPORT_ON_START"
        value = "false"
      }

      env {
        name = "DATABASE_URL"
        value_source {
          secret_key_ref {
            secret  = google_secret_manager_secret.database_url.secret_id
            version = "latest"
          }
        }
      }

      dynamic "env" {
        for_each = var.virtualbrain_enabled ? [1] : []
        content {
          name = "VIRTUALBRAIN_API_KEY"
          value_source {
            secret_key_ref {
              secret  = google_secret_manager_secret.virtualbrain_api_key.secret_id
              version = "latest"
            }
          }
        }
      }

      startup_probe {
        http_get {
          path = "/ping"
        }
      }
    }
  }

  depends_on = [
    google_secret_manager_secret_iam_member.api_reads_key,
    google_secret_manager_secret_iam_member.database_url_readers,
    google_secret_manager_secret_version.database_url,
    google_project_iam_member.sql_clients,
  ]
}

# Imports the Pokédex into Cloud SQL, then stops. Same image as the API, another command.
# Run by deploy.sh after each deploy: it only fetches the missing Pokémon, so it is quick once full.
resource "google_cloud_run_v2_job" "import" {
  name                = "${var.name}-import"
  location            = var.region
  deletion_protection = false

  template {
    task_count = 1

    template {
      service_account = google_service_account.importer.email
      timeout         = "900s"
      max_retries     = 2

      volumes {
        name = local.sql_volume
        cloud_sql_instance {
          instances = [google_sql_database_instance.main.connection_name]
        }
      }

      containers {
        image   = "${local.registry}/api:${var.image_tag}"
        command = ["node", "dist/importJob.js"]

        resources {
          limits = {
            cpu    = "1"
            memory = "512Mi"
          }
        }

        volume_mounts {
          name       = local.sql_volume
          mount_path = "/cloudsql"
        }

        env {
          name = "DATABASE_URL"
          value_source {
            secret_key_ref {
              secret  = google_secret_manager_secret.database_url.secret_id
              version = "latest"
            }
          }
        }
      }
    }
  }

  depends_on = [
    google_secret_manager_secret_iam_member.database_url_readers,
    google_secret_manager_secret_version.database_url,
    google_project_iam_member.sql_clients,
  ]
}

resource "google_cloud_run_v2_service" "web" {
  name                = "${var.name}-web"
  location            = var.region
  ingress             = "INGRESS_TRAFFIC_ALL"
  deletion_protection = false

  template {
    service_account                  = google_service_account.web.email
    timeout                          = "300s"
    max_instance_request_concurrency = 200

    scaling {
      min_instance_count = 0
      max_instance_count = 3
    }

    containers {
      image = "${local.registry}/web:${var.image_tag}"

      ports {
        container_port = 80
      }

      resources {
        limits = {
          cpu    = "1"
          memory = "256Mi"
        }
        cpu_idle = true
      }

      env {
        name  = "BACKEND_URL"
        value = google_cloud_run_v2_service.api.uri
      }
    }
  }
}

# Both services are public. The API stays reachable directly (curl, health checks):
# it is protected by its rate limits and input validation, like in local mode.
resource "google_cloud_run_v2_service_iam_member" "public" {
  for_each = {
    api = google_cloud_run_v2_service.api.name
    web = google_cloud_run_v2_service.web.name
  }

  name     = each.value
  location = var.region
  role     = "roles/run.invoker"
  member   = "allUsers"
}
