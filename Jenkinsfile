
pipeline {
    agent any

    options {
        timestamps()
    }

    environment {
        COMPOSE_COMMAND = 'C:\\ProgramData\\Docker\\cli-plugins\\docker-compose.exe'
    }

    stages {

        stage('Check Tools') {
            steps {
                echo 'Checking installed development tools...'

                bat 'git --version'
                bat 'node --version'
                bat 'npm --version'
                bat 'docker --version'

                bat '"C:\\ProgramData\\Docker\\cli-plugins\\docker-compose.exe" version'
            }
        }


        stage('Initialize Git Submodules') {
            steps {
                echo 'Downloading FreshMart backend submodule...'

                bat 'git submodule sync --recursive'
                bat 'git submodule update --init --recursive'

                bat '''
                    if not exist "backend\\package.json" (
                        echo ERROR: backend\\package.json is still missing.
                        exit /b 1
                    )
                    echo SUCCESS: Backend package.json found.
                '''
            }
        }

        stage('Install and Test Backend') {
            steps {
                echo 'Installing backend dependencies and running tests...'

                dir('backend') {
                    bat 'npm install'
                    bat 'npm test -- --runInBand'
                }
            }
        }

        stage('Build Frontend') {
            steps {
                echo 'Installing frontend dependencies and building application...'

                dir('frontend') {
                    bat 'npm install'
                    bat 'npm run build'
                }
            }
        }

        stage('Build Docker Containers') {
            steps {
                echo 'Building FreshMart Docker containers...'

                bat '"C:\\ProgramData\\Docker\\cli-plugins\\docker-compose.exe" build'
            }
        }

        stage('Deploy with Docker Compose') {
            steps {
                echo 'Deploying FreshMart services...'

                bat '"C:\\ProgramData\\Docker\\cli-plugins\\docker-compose.exe" up -d'

                bat '"C:\\ProgramData\\Docker\\cli-plugins\\docker-compose.exe" ps'
            }
        }
    }

    post {
        success {
            echo 'SUCCESS: FreshMart pipeline completed successfully!'
        }

        failure {
            echo 'FAILURE: FreshMart pipeline failed. Check the stage logs.'
        }

        always {
            echo 'Jenkins pipeline execution finished.'
        }
    }
}
