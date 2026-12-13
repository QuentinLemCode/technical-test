terraform {
  required_version = ">= 1.6"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 7.0"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }

  # Local state by default. For a team, keep it in a GCS bucket instead:
  # backend "gcs" {
  #   bucket = "my-terraform-state"
  #   prefix = "pokebattle"
  # }
}

provider "google" {
  project = var.project_id
  region  = var.region
}
