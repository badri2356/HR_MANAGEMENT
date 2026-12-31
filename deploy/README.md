# Deploy NexusHR

| Where | Files | Use it for |
|---|---|---|
| Your computer | `docker-compose.yml` | Development (steps in `NexusHR-React/README.md`) |
| One server | + `docker-compose.prod.yml` | Small production setup |
| Kubernetes | `deploy/helm/nexushr` | Several servers, autoscaling, monitoring |

## One server (Docker Compose)

1. Copy `.env.example` to `.env`, fill in the secrets, and set `FRONTEND_URL` to the real address, e.g. `https://hr.example.com`.
2. Start it. Use both `-f` files in every command (`ps`, `logs`, `down` too):

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

What the second file changes:

- Only the frontend has an open port. Postgres, Redis, the gateway and the services are reachable only inside Docker.
- SQL logs, password links in logs and the demo accounts on the login page are off.
- Swagger is on, because the evaluators need it: `FRONTEND_URL/swagger-ui.html`. Choose the service at the top right. nginx forwards only these documentation pages, so no other port is open.
  - To call protected endpoints: run `POST /api/auth/login`, copy the `accessToken`, and paste it under "Authorize".
  - Anyone who knows the address can read the list of endpoints. The data still needs a login.
  - To turn it off, put `SWAGGER_ENABLED=false` in `.env` and run the command above again. All Swagger pages then answer 404.
  - The Kubernetes chart has it off.
- The gateway accepts API calls and WebSocket connections (`/ws`) only from `FRONTEND_URL`. Other websites get 403.

The frontend speaks plain http, so put something with a TLS certificate in front of it (e.g. Caddy or a load balancer). nginx then sees one address for all users, so they share one rate limit. To fix that, add `set_real_ip_from <address of the proxy>;` and `real_ip_header X-Forwarded-For;` to `NexusHR-React/nginx/default.conf.template`.

## Kubernetes

You need: a cluster with an ingress controller, a default storage class and metrics-server (k3s has all three), plus `kubectl` and `helm`.

**1. Build the images and push them** to a registry the cluster can read:

```bash
R=ghcr.io/your-name/nexushr
docker build -t $R/api-gateway:1      "Backend NexusHR/api-gateway"
docker build -t $R/auth-service:1     "Backend NexusHR/auth-service"
docker build -t $R/employee-service:1 "Backend NexusHR/employee-service"
docker build -t $R/frontend:1 --build-arg VITE_SHOW_DEMO_ACCOUNTS=false NexusHR-React
for s in api-gateway auth-service employee-service frontend; do docker push $R/$s:1; done
```

**2. Make the namespace and the Secret.** Use your own values, and never save them in git:

```bash
kubectl create namespace nexushr
kubectl -n nexushr create secret generic nexushr-secrets \
  --from-literal=POSTGRES_PASSWORD="$(openssl rand -hex 24)" \
  --from-literal=REDIS_PASSWORD="$(openssl rand -hex 24)" \
  --from-literal=GRAFANA_PASSWORD="$(openssl rand -hex 24)" \
  --from-literal=JWT_SECRET="$(openssl rand -base64 48)"
```

**3. Write `my-values.yaml`** (all settings are explained in `helm/nexushr/values.yaml`):

```yaml
imageRegistry: ghcr.io/your-name/
gateway:  { image: nexushr/api-gateway:1 }
auth:     { image: nexushr/auth-service:1 }
employee: { image: nexushr/employee-service:1 }
frontend: { image: nexushr/frontend:1 }
ingress:
  host: hr.your-company.com
  tlsSecretName: nexushr-tls     # a TLS Secret, e.g. made by cert-manager
```

**4. Install, and later update, with the same command:**

```bash
helm upgrade --install nexushr deploy/helm/nexushr -n nexushr -f my-values.yaml
kubectl -n nexushr get pods,hpa
```

**5. First admin** (then set the password like in `NexusHR-React/README.md`; this needs a mail server, because links are never logged here):

```bash
kubectl -n nexushr exec -i postgres-0 -- psql -U nexushr -d hr_management -v email=you@example.com < deploy/postgres/first-admin.sql
```

### Without Helm

`deploy/k8s/nexushr.yaml` is the same chart as plain YAML with the default values. Change the host and the images in it, then `kubectl apply -n nexushr -f deploy/k8s/nexushr.yaml`.

Don't change the chart in that file. After a chart change, make it again (CI checks this):

```bash
helm template nexushr deploy/helm/nexushr --namespace nexushr > deploy/k8s/nexushr.yaml
```

### Monitoring

```bash
kubectl -n nexushr get secret nexushr-secrets -o jsonpath='{.data.GRAFANA_PASSWORD}' | base64 -d   # user: admin
kubectl -n nexushr port-forward svc/grafana 3001:3000                                              # http://localhost:3001
```

- CPU, memory and network of every pod work out of the box.
- Requests, errors, response times and Java heap need `/actuator/prometheus` in the three services. They don't have it yet, so `monitoring.appMetrics` is `false` and those four graphs are empty.
- Grafana and Prometheus are not reachable from outside. There are no alerts yet.

### Good to know

- **Autoscaling (HPA):** gateway, auth-service and frontend. `employee-service` always has one pod: live notifications are kept in its memory, the nightly attendance job would run twice, and uploads are on one disk.
- **Rate limits** use the client address. Many clusters hide it (every user looks like one address). If so, set `externalTrafficPolicy: Local` on the Service of your ingress controller.
- **Backups:** the chart makes none. For real data, use a managed Postgres or a backup job.
- `helm uninstall` keeps the disks of Postgres, Redis, Prometheus and the uploaded documents.
