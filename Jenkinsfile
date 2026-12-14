
pipeline {
    agent any

    options {
        timestamps()
    }

    parameters {
        choice(name: 'DEPLOY_MODE', choices: ['Compose', 'Kubernetes', 'Helm', 'None'], description: 'Choose the local deployment target')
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


        stage('Install and Test Backend') {
            steps {
                echo 'Installing backend dependencies and running tests...'

                bat 'docker rm -f freshmart-db >nul 2>&1 || exit /b 0'
                bat '"C:\\ProgramData\\Docker\\cli-plugins\\docker-compose.exe" up -d db'
                script {
                    timeout(time: 2, unit: 'MINUTES') {
                        waitUntil {
                            def ready = bat(returnStatus: true, script: '"C:\\ProgramData\\Docker\\cli-plugins\\docker-compose.exe" exec -T db pg_isready -U freshmart -d freshmart >nul 2>&1')
                            if (ready != 0) {
                                sleep(time: 2, unit: 'SECONDS')
                            }
                            return ready == 0
                        }
                    }
                }

                withEnv(["DATABASE_URL=postgres://freshmart:freshmart_dev_password@localhost:5433/freshmart"]) {
                    dir('backend') {
                        bat 'npm install'
                        bat 'npm test -- --runInBand'
                    }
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
            when { environment name: 'DEPLOY_MODE', value: 'Compose' }
            steps {
                echo 'Deploying FreshMart services...'

                bat 'docker rm -f freshmart-db freshmart-backend freshmart-frontend >nul 2>&1 || exit /b 0'
                bat '"C:\\ProgramData\\Docker\\cli-plugins\\docker-compose.exe" up -d'

                bat '"C:\\ProgramData\\Docker\\cli-plugins\\docker-compose.exe" ps'
            }
        }

        stage('Deploy to Minikube') {
            when { environment name: 'DEPLOY_MODE', value: 'Kubernetes' }
            steps {
                echo 'Building and deploying FreshMart to Kubernetes...'

                bat 'minikube start --driver=docker'
                bat 'docker build -t freshmart-backend:1.0 ./backend'
                bat 'docker build -t freshmart-frontend:1.0 ./frontend'
                bat 'minikube image load freshmart-backend:1.0'
                bat 'minikube image load freshmart-frontend:1.0'
                bat 'kubectl apply -f k8s/'
                bat 'kubectl rollout status deployment/freshmart-backend -n freshmart --timeout=180s'
                bat 'kubectl rollout status deployment/freshmart-frontend -n freshmart --timeout=180s'
                bat 'kubectl get pods,services -n freshmart'
            }
        }

        stage('Deploy with Helm') {
            when { environment name: 'DEPLOY_MODE', value: 'Helm' }
            steps {
                echo 'Building and deploying FreshMart with Helm...'

                bat 'minikube start --driver=docker'
                bat 'docker build -t freshmart-backend:1.0 ./backend'
                bat 'docker build -t freshmart-frontend:1.0 ./frontend'
                bat 'minikube image load freshmart-backend:1.0'
                bat 'minikube image load freshmart-frontend:1.0'
                bat 'helm upgrade --install freshmart ./helm/freshmart --namespace freshmart --create-namespace'
                bat 'kubectl rollout status deployment/freshmart-backend -n freshmart --timeout=180s'
                bat 'kubectl rollout status deployment/freshmart-frontend -n freshmart --timeout=180s'
                bat 'kubectl get pods,services -n freshmart'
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
