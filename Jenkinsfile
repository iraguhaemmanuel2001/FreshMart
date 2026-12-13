pipeline {
  agent any
  options { timestamps(); disableConcurrentBuilds() }
  environment {
    DEPLOY_TO_COMPOSE = 'false'
  }
  stages {
    stage('Checkout') { steps { checkout scm } }
    stage('Install and test API') {
      steps {
        dir('backend') {
          sh 'npm install'
          sh 'npm test'
        }
      }
    }
    stage('Build containers') {
      steps { sh 'docker compose build' }
    }
    stage('SAST and dependency audit') {
      steps {
        sh 'docker run --rm -v "$WORKSPACE:/src" semgrep/semgrep semgrep scan --config auto /src'
        dir('backend') { sh 'npm audit --audit-level=high' }
      }
    }
    stage('Deploy to local Compose') {
      when { expression { return env.DEPLOY_TO_COMPOSE == 'true' } }
      steps { sh 'docker compose up -d --build' }
    }
  }
  post {
    always { sh 'docker compose ps || true' }
    success { echo 'FreshMart pipeline completed successfully.' }
    failure { echo 'Pipeline failed. Review the stage logs before deploying.' }
  }
}
