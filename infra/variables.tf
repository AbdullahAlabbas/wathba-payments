variable "project_id" {
  type = string
}

variable "region" {
  type    = string
  default = "me-central1"
}

variable "github_repository" {
  type    = string
  default = "AbdullahAlabbas/wathba-payments"
}

variable "webhook_secret" {
  type      = string
  sensitive = true
  ephemeral = true
}
