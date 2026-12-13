output "url" {
  description = "The application"
  value       = google_cloud_run_v2_service.web.uri
}

output "api_url" {
  description = "The API, also reachable at <url>/api"
  value       = google_cloud_run_v2_service.api.uri
}

output "registry" {
  description = "Where deploy.sh pushes the images"
  value       = local.registry
}

output "builder_service_account" {
  value = google_service_account.builder.email
}

output "build_sources_bucket" {
  value = google_storage_bucket.build_sources.name
}

output "api_key_secret" {
  description = "Add the VirtualBrain API key as a version of this secret"
  value       = google_secret_manager_secret.virtualbrain_api_key.secret_id
}

output "import_job" {
  description = "Run it with: gcloud run jobs execute <name> --region <region> --wait (add --args=--refresh to fetch every Pokémon again)"
  value       = google_cloud_run_v2_job.import.name
}

output "database_instance" {
  description = "Cloud SQL connection name"
  value       = google_sql_database_instance.main.connection_name
}
