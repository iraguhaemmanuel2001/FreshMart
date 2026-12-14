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
- Web application: http://localhost:3001
- API health: http://localhost:5000/api/health
- API products: http://localhost:5000/api/products

Seed data is loaded automatically when PostgreSQL first creates its data volume. To reset the demo database:
```powershell
docker compose down -v
docker compose up --build -d
```
WARNING: `down -v` deletes the local database volume and all data stored in it.

## Task 2 — Docker Compose
Compose starts `frontend`, `backend` and `db` on a private network. The frontend is published on port `3001`, the API on `5000`, and PostgreSQL on `5433` for local integration tests. The backend waits for the database health check before starting.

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
6. Run **Build with Parameters**. Use `None` to validate build and tests without deploying, or select `Compose`, `Kubernetes`, or `Helm`.

The current Windows Jenkinsfile expects Docker Compose at `C:\ProgramData\Docker\cli-plugins\docker-compose.exe`. Ensure Docker, Node.js, and npm are available to the Jenkins service account; Kubernetes and Helm modes additionally require Minikube, `kubectl`, and Helm.

## Task 4 — Unit and integration tests
Backend tests:
```powershell
docker compose up -d db
cd backend
npm install
$env:DATABASE_URL="postgres://freshmart:freshmart_dev_password@localhost:5433/freshmart"
npm test
```
- Unit test: validates the stock calculation/business rule.
- Integration tests require the Compose database, verify successful database health, and check seeded product data. They fail if the database is unavailable or uninitialized.
The integration tests use the configured local database. Do not point tests at production data.

## Task 5 — SAST
GitHub Actions runs Semgrep with its recommended rules and `npm audit` on backend dependencies.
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
4. On a version tag, the workflow uses its repository-scoped `GITHUB_TOKEN` permission to publish images to GitHub Container Registry and create a GitHub Release; no custom registry secrets are required.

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
kubectl rollout status deployment/freshmart-db -n freshmart --timeout=180s
kubectl rollout status deployment/freshmart-backend -n freshmart --timeout=180s
kubectl rollout status deployment/freshmart-frontend -n freshmart --timeout=180s
kubectl get pods,services,pvc -n freshmart
```
Open the frontend:
```powershell
minikube service freshmart-frontend -n freshmart
```
Check API:
```powershell
kubectl port-forward -n freshmart service/backend 5000:5000
```
Then browse http://localhost:5000/api/health.
PostgreSQL initializes its schema and sample data when the persistent volume is first created. The PVC preserves database files across pod restarts; deleting the PVC deletes the database data.

## Task 9 — Helm packaging and deployment
Install the chart:
```powershell
helm upgrade --install freshmart ./helm/freshmart --namespace freshmart --create-namespace
kubectl rollout status deployment/freshmart-db -n freshmart --timeout=180s
kubectl rollout status deployment/freshmart-backend -n freshmart --timeout=180s
kubectl rollout status deployment/freshmart-frontend -n freshmart --timeout=180s
kubectl get pods,services,pvc -n freshmart
```
Open the app:
```powershell
minikube service freshmart-frontend -n freshmart
```
Customize values in `helm/freshmart/values.yaml`. Remove the release with:
```powershell
helm uninstall freshmart --namespace freshmart
```
The chart provisions a persistent volume claim and initializes the database from its packaged `files/init.sql` on first creation.
The Helm chart intentionally retains its database PVC when the release is uninstalled. Delete it explicitly only when you want to permanently erase the data:
```powershell
kubectl delete pvc freshmart-db-data -n freshmart
```

## Demo login / security note
This starter does not implement user login, role-based authorization, payment processing, tax rules or production-grade secrets management. It is an educational project foundation. Never use the sample database password in production. Before real use, add authentication, authorization, input validation, audit logging, TLS, backups, migrations and secrets management.

## Troubleshooting
- Port conflict: change host ports in `docker-compose.yml`.
- Backend cannot connect to DB: run `docker compose logs db backend`; inside Compose the hostname is `db`, not `localhost`. Host-based tests use port `5433`.
- Frontend cannot reach API: Vite dev proxy is not used in the production Nginx container; the frontend uses `/api` and Nginx proxies to `backend`.
- Minikube image pull errors: ensure the image tags in manifests match the tags built into Minikube and use `imagePullPolicy: IfNotPresent`.
- Jenkins cannot access Docker: verify Docker Desktop is running and Jenkins agent identity has Docker access.
- Jenkins reports `docker: unknown command: docker compose`: install the Docker Compose v2 plugin or make `docker-compose.exe` available on the Jenkins service account's `PATH`.
- Kubernetes database data persists in its PVC. Deleting the `freshmart-db-data` PVC removes the stored database contents.
