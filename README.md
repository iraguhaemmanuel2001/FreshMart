# FreshMart Supermarket Management System

A learning/reference implementation for a three-branch supermarket chain in Kigali.

## Stack
- React + Vite frontend
- Node.js + Express REST API
- PostgreSQL database
- Docker and Docker Compose
- Jenkins declarative pipeline
- GitHub Actions CI/release workflow
- Jest + Supertest tests
- Semgrep SAST and npm audit
- Minikube Kubernetes manifests
- Helm chart

## Prerequisites (Windows)
Install Docker Desktop, Git, Node.js 20+, Java 17+, Jenkins, kubectl, Minikube and Helm.
For local Kubernetes, enable Docker Desktop's WSL2 backend. Start Docker Desktop before running commands.
Use PowerShell for the commands below.

## Project layout
- `backend/` Express API, SQL schema, unit and integration tests
- `frontend/` React application
- `docker-compose.yml` local multi-container environment
- `Jenkinsfile` declarative CI/CD pipeline
- `.github/workflows/` GitHub Actions build, test, security and release workflow
- `k8s/` plain Kubernetes manifests
- `helm/freshmart/` Helm chart

## Task 1 — Build and run with Docker
From the project root:
```powershell
docker compose build
docker compose up -d
docker compose ps
```
Open:
- Web application: http://localhost:3000
- API health: http://localhost:5000/api/health
- API products: http://localhost:5000/api/products

Seed data is loaded automatically when PostgreSQL first creates its data volume. To reset the demo database:
```powershell
docker compose down -v
docker compose up --build -d
```
WARNING: `down -v` deletes the local database volume and all data stored in it.

## Task 2 — Docker Compose
Compose starts `frontend`, `backend` and `db` on a private network. PostgreSQL is not published to the host by default. The backend waits for the database health check before starting.

Useful commands:
```powershell
docker compose logs -f
docker compose logs -f backend
docker compose restart backend
docker compose down
```

## Task 3 — Jenkins declarative build pipeline
1. Install Jenkins and the Pipeline, Git and Docker Pipeline plugins.
2. Ensure the Jenkins service account can run Docker commands. On Windows, run Jenkins under an account that has access to Docker Desktop, then restart the Jenkins service.
3. Create a Pipeline job and select **Pipeline script from SCM**.
4. Set SCM to Git, enter your GitHub repository URL and branch `main`, and set Script Path to `Jenkinsfile`.
5. Configure credentials if the repository is private.
6. Run **Build Now**. The pipeline checks out, installs, builds, tests and scans the project.

The Jenkinsfile supports either the Docker Compose v2 plugin (`docker compose`) or the standalone `docker-compose.exe`; ensure one is installed and available on the Jenkins service account's `PATH`. If your Jenkins executor is a Linux agent, use a Linux Docker-capable agent instead of the Windows service.

## Task 4 — Unit and integration tests
Backend tests:
```powershell
cd backend
npm install
npm test
```
- Unit test: validates the stock calculation/business rule.
- Integration test: starts the API against a test database and checks health and product endpoints.
For the integration test, start the Compose database first:
```powershell
cd ..
docker compose up -d db
cd backend
$env:DATABASE_URL="postgres://freshmart:freshmart_dev_password@localhost:5433/freshmart"
npm test
```
The integration test uses the configured database. Do not point tests at production data.

## Task 5 — SAST
The pipeline runs Semgrep with its recommended rules and `npm audit`.
Local scan:
```powershell
docker run --rm -v "${PWD}:/src" semgrep/semgrep semgrep scan --config auto /src
```
A security scan can report findings that need review. Fix or document findings; do not simply suppress them.

## Task 6 — GitHub Actions automated releases
1. Create a GitHub repository named `FreshMart-DevOps`.
2. Push this project to the `main` branch:
```powershell
git init
git add .
git commit -m "Initial FreshMart DevOps project"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/FreshMart-DevOps.git
git push -u origin main
```
3. GitHub Actions runs on pushes and pull requests. Create a version tag to trigger a release:
```powershell
git tag v1.0.0
git push origin v1.0.0
```
4. For container publishing, add repository Actions secrets `GHCR_TOKEN` (a GitHub token with package write permission) and `GHCR_USER` (your GitHub username). The workflow publishes images to GitHub Container Registry when a version tag is pushed.

## Task 7 — Jenkins automated deployment
The Jenkinsfile includes a `DEPLOY_MODE` build parameter:
- `Compose`: deploy through Docker Compose.
- `Kubernetes`: build images and apply `k8s/`.
- `Helm`: build images and install or upgrade the Helm chart.
- `None`: build and test without deployment.
- The Jenkins agent must have Docker; Kubernetes and Helm modes also require `minikube`, `kubectl`, and `helm`.
- For a real branch rollout, use a staging environment, backups, health checks and a controlled rolling deployment window. Do not deploy directly to live cashier terminals without operational testing.

## Task 8 — Deploy to Minikube
Start the local cluster:
```powershell
minikube start --driver=docker
kubectl get nodes
```
Build images inside Minikube's Docker daemon:
```powershell
minikube image build -t freshmart-backend:1.0 ./backend
minikube image build -t freshmart-frontend:1.0 ./frontend
```
Apply the manifests:
```powershell
kubectl apply -f k8s/
kubectl get pods
kubectl get services
```
Open the frontend:
```powershell
minikube service freshmart-frontend
```
Check API:
```powershell
kubectl port-forward service/freshmart-backend 5000:5000
```
Then browse http://localhost:5000/api/health.

## Task 9 — Helm packaging and deployment
Install the chart:
```powershell
helm upgrade --install freshmart ./helm/freshmart
kubectl get pods
kubectl get services
```
Open the app:
```powershell
minikube service freshmart-frontend
```
Customize values in `helm/freshmart/values.yaml`. Remove the release with:
```powershell
helm uninstall freshmart
```

## Demo login / security note
This starter does not implement user login, role-based authorization, payment processing, tax rules or production-grade secrets management. It is an educational project foundation. Never use the sample database password in production. Before real use, add authentication, authorization, input validation, audit logging, TLS, backups, migrations and secrets management.

## Troubleshooting
- Port conflict: change host ports in `docker-compose.yml`.
- Backend cannot connect to DB: run `docker compose logs db backend`; inside Compose the hostname is `db`, not `localhost`.
- Frontend cannot reach API: Vite dev proxy is not used in the production Nginx container; the frontend uses `/api` and Nginx proxies to `backend`.
- Minikube image pull errors: ensure the image tags in manifests match the tags built into Minikube and use `imagePullPolicy: IfNotPresent`.
- Jenkins cannot access Docker: verify Docker Desktop is running and Jenkins agent identity has Docker access.
- Jenkins reports `docker: unknown command: docker compose`: install the Docker Compose v2 plugin or make `docker-compose.exe` available on the Jenkins service account's `PATH`.
