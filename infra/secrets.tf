locals {
  secrets = toset(["database-url", "webhook-secret"])
}

resource "google_secret_manager_secret" "app" {
  for_each  = local.secrets
  secret_id = each.key

  replication {
    user_managed {
      replicas {
        location = var.region
      }
    }
  }
}

resource "google_secret_manager_secret_version" "database_url" {
  secret                 = google_secret_manager_secret.app["database-url"].id
  secret_data_wo_version = 1
  secret_data_wo = join("", [
    "postgresql://app:${ephemeral.random_password.database.result}@localhost/payments",
    "?host=/cloudsql/${google_sql_database_instance.main.connection_name}&connection_limit=5",
  ])
}

resource "google_secret_manager_secret_version" "webhook_secret" {
  secret                 = google_secret_manager_secret.app["webhook-secret"].id
  secret_data_wo         = var.webhook_secret
  secret_data_wo_version = 1
}

resource "google_secret_manager_secret_iam_member" "app" {
  for_each  = google_secret_manager_secret.app
  secret_id = each.value.id
  role      = "roles/secretmanager.secretAccessor"
  member    = google_service_account.app.member
}
