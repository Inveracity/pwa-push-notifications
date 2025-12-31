variable "now" {
  default = ""
}


job "pwa" {
  datacenters = ["linode"]
  type        = "service"
  namespace   = "default"

  group "pwa" {
    count = 1

    network {
      port "http" {
        to = 3000
      }
    }

    service {
      name     = "pwa"
      provider = "nomad"
      port     = "http"
      tags = [
        "traefik.enable=true",
        "traefik.http.routers.pwa.rule=Host(`pwa.christopherbaklid.com`)",
        "traefik.http.routers.pwa.entrypoints=websecure",
        "traefik.http.routers.pwa.tls.certresolver=myresolver",
        "traefik.http.routers.pwa.tls=true",
      ]
    }

    task "server" {
      driver = "docker"

      env {
        now = "${var.now}"
      }

      config {
        image = "inveracity/pwa-test:latest"
        ports = ["http"]
        // Mount the UI from disk for dynamically updating the UI
        # volumes = [
        #   "/opt/pwa/ui:/server/ui:ro",
        #   "/opt/pwa/pb_data:/server/pb_data:rw",
        # ]
      }
      resources {
        cpu    = 100
        memory = 100
      }
    }
  }
}