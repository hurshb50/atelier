group "default" {
  targets = ["work-desktop", "work-server", "personal-desktop", "personal-server"]
}

target "work-desktop" {
  args = {
    BASE_IMAGE = "desktop-packages"
    CACHE_ID   = "work-desktop"
    PROFILE    = "work-desktop"
  }
  tags = ["atelier-test:latest"]
}

target "work-server" {
  args = {
    BASE_IMAGE = "common-packages"
    CACHE_ID   = "work-server"
    PROFILE    = "work-server"
  }
  tags = ["atelier-test-server:latest"]
}

target "personal-desktop" {
  args = {
    BASE_IMAGE = "desktop-packages"
    CACHE_ID   = "personal-desktop"
    PROFILE    = "personal-desktop"
  }
  tags = ["atelier-test-personal-desktop:latest"]
}

target "personal-server" {
  args = {
    BASE_IMAGE = "common-packages"
    CACHE_ID   = "personal-server"
    PROFILE    = "personal-server"
  }
  tags = ["atelier-test-personal-server:latest"]
}
