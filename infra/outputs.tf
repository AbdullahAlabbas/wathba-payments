output "service_url" {
  value = google_cloud_run_v2_service.app.uri
}

output "deployer" {
  value = google_service_account.deployer.email
}

output "workload_identity_provider" {
  value = google_iam_workload_identity_pool_provider.github.name
}
