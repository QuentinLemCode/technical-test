# Deployment on Google Cloud (Terraform + Cloud Run)

```
              ┌──────────────── Cloud Run ────────────────┐
browser ──▶  pokebattle-web (nginx) ── /api ──▶ pokebattle-api (Node) ──▶ VirtualBrain
              static React app                       │  reads               key from Secret Manager
                                                     ▼
              pokebattle-import (Cloud Run Job) ──▶ Cloud SQL for PostgreSQL ◀── /cloudsql socket
              fetches PokeAPI, writes
```

## Deploy

Requirements: a GCP project with billing, `terraform` ≥ 1.6, `gcloud` logged in twice
(`gcloud auth login` for the CLI, `gcloud auth application-default login` for Terraform).

```bash
infra/deploy.sh my-gcp-project            # region europe-west1 by default
```

The script:
1. creates the APIs, the Artifact Registry repository, the secret and the service accounts (`terraform apply -target=…`)
2. asks once for the VirtualBrain API key (hidden input, or `VIRTUALBRAIN_API_KEY=… infra/deploy.sh …`) and stores it in Secret Manager
3. builds both images with Cloud Build, tagged with the git commit
4. creates Cloud SQL (about 10 minutes the first time) and deploys the two Cloud Run services and the import job
5. runs the import job, which fills the database (only the missing Pokémon: quick once it is full), and prints the URL

To fetch every Pokémon again (new fields in the stored data):
`gcloud run jobs execute pokebattle-import --region europe-west1 --args=--refresh --wait`

Run it again to deploy a new version. On a brand new project, IAM changes can take a minute to apply: if step 3 is refused, run the script again.

To delete everything: `cd infra && terraform destroy -var project_id=my-gcp-project -var image_tag=x`.

## Choices

| Choice | Why |
|---|---|
| **Two services, one origin** | nginx serves the app and forwards `/api` to the API (`BACKEND_URL`). No CORS, and `proxy_buffering off` keeps the LLM stream flowing. |
| **Cloud SQL for PostgreSQL** | The Pokédex lives outside the containers: it survives deploys, and every API instance reads the same data. Smallest machine (`db-f1-micro`, about $10/month), zonal, daily backups kept 7 days. |
| **Import as a Cloud Run Job** | A Cloud Run container only gets CPU while it handles a request, so the background import of the local setup could stall. The job runs the same code to completion, then stops. The API reads, and shows the progress while the job fills the database. |
| **No open network access to the database** | Public IP but no authorized network: Cloud Run reaches it through the Cloud SQL connector (`/cloudsql` socket), authenticated by IAM (`roles/cloudsql.client`) and encrypted. |
| **Database URL in Secret Manager** | Terraform generates the password and writes the connection URL as a secret, read by the API and the job. The password is therefore in the Terraform state: keep the state private (gcs backend). |
| **API capped at 1 instance** | Turn-based battles still live in memory, so each round must reach the instance that created the battle. Moving them to a PostgreSQL table behind `battleStore.ts` would lift this limit. |
| **Secret value outside Terraform** | Terraform creates the secret, `gcloud` adds its value: the key is never in the Terraform state, the repo or the image. |
| **One service account per component** | The API reads its two secrets and connects to Cloud SQL, the import job only does the latter, the web app can do nothing, the builder can only push images, read its sources and write logs. |
| **Scale to zero** | `min_instance_count = 0`: Cloud Run is free when nobody plays (Cloud SQL is not: it always runs). The first request after a pause takes a second or two. Set it to 1 to avoid this. |
| **Local Terraform state** | Simplest for one person. For a team, uncomment the `gcs` backend in `versions.tf`. |

Not done yet, to go further: CD from GitHub Actions with Workload Identity Federation (no service account key),
a custom domain, and making the API private (internal ingress, reached by nginx through Direct VPC egress).
