
pipeline {
    agent any

    options {
        timestamps()
    }

    stages {

        stage('Check Tools') {
            steps {
                bat 'git --version'
                bat 'node --version'
                bat 'npm --version'
                bat 'docker --version'
                bat 'docker compose version'
            }
        }

        stage('Install and Test Backend') {
            steps {
                dir('backend') {
                    bat 'npm install'
                    bat 'npm test -- --runInBand'
                }
            }
        }

        stage('Build Frontend') {
            steps {
                dir('frontend') {
                    bat 'npm install'
                    bat 'npm run build'
                }
            }
        }

        stage('Build Docker Containers') {
            steps {
                bat 'docker compose build'
            }
        }

        stage('Deploy with Docker Compose') {
            steps {
                bat 'docker compose up -d'
                bat 'docker compose ps'
            }
        }
    }

    post {
        success {
            echo 'FreshMart pipeline completed successfully!'
        }
        failure {
            echo 'FreshMart pipeline failed. Check the stage logs.'
        }
        always {
            echo 'Jenkins pipeline execution finished.'
        }
    }
}
