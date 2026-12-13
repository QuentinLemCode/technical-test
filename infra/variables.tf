variable "project_id" {
  description = "GCP project to deploy into"
  type        = string
}

variable "region" {
  description = "Region of Cloud Run, Artifact Registry and the build bucket"
  type        = string
  default     = "europe-west1"
}

variable "name" {
  description = "Prefix of every resource name"
  type        = string
  default     = "pokebattle"
}

variable "image_tag" {
  description = "Tag of the api and web images to deploy (deploy.sh uses the git commit)"
  type        = string
}

variable "virtualbrain_enabled" {
  description = "Read the VirtualBrain API key from Secret Manager. false runs the offline demo game master."
  type        = bool
  default     = true
}

variable "database_tier" {
  description = "Cloud SQL machine type. db-f1-micro (shared core) is the cheapest, about $10/month."
  type        = string
  default     = "db-f1-micro"
}

variable "database_deletion_protection" {
  description = "Refuse to delete the Cloud SQL instance. Off by default: the Pokédex can be imported again."
  type        = bool
  default     = false
}

variable "api_max_instances" {
  description = "Battles and caches live in memory: keep 1 until they move to Redis (Memorystore)"
  type        = number
  default     = 1
}
