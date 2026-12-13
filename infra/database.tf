# PostgreSQL on Cloud SQL: the Pokédex (pokemons and pokemon_moves tables, created by the app).

resource "google_sql_database_instance" "main" {
  name                = "${var.name}-db"
  region              = var.region
  database_version    = "POSTGRES_17"
  deletion_protection = var.database_deletion_protection

  settings {
    # Shared-core machine types only exist in the Enterprise edition
    edition           = "ENTERPRISE"
    tier              = var.database_tier
    availability_type = "ZONAL"
    disk_type         = "PD_SSD"
    disk_size         = 10

    # Public IP without any authorized network: only reachable through the Cloud SQL connector
    # (the /cloudsql socket of Cloud Run), which authenticates with IAM and encrypts the traffic
    ip_configuration {
      ipv4_enabled = true
      ssl_mode     = "ENCRYPTED_ONLY"
    }

    backup_configuration {
      enabled    = true
      start_time = "03:00"
      backup_retention_settings {
        retained_backups = 7
      }
    }
  }

  depends_on = [google_project_service.apis]
}

resource "google_sql_database" "pokebattle" {
  name     = var.name
  instance = google_sql_database_instance.main.name
}

# Letters and digits only, so the password can go into a URL as is
resource "random_password" "database" {
  length  = 32
  special = false
}

resource "google_sql_user" "app" {
  name     = var.name
  instance = google_sql_database_instance.main.name
  password = random_password.database.result
}

# The connection URL, through the Cloud SQL socket that Cloud Run mounts in /cloudsql.
# Terraform generates the password, so it is also in the Terraform state: keep the state private
# (the gcs backend in versions.tf encrypts it at rest and restricts its access).
resource "google_secret_manager_secret" "database_url" {
  secret_id = "${var.name}-database-url"

  replication {
    auto {}
  }

  depends_on = [google_project_service.apis]
}

resource "google_secret_manager_secret_version" "database_url" {
  secret      = google_secret_manager_secret.database_url.id
  secret_data = "postgres://${google_sql_user.app.name}:${random_password.database.result}@localhost/${google_sql_database.pokebattle.name}?host=/cloudsql/${google_sql_database_instance.main.connection_name}"
}
