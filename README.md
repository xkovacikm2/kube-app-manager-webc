# Kube App Manager WebC

Small Lit application launcher that renders a homepage grid and a collapsible left drawer from an apps manifest, then opens the selected app inside the shell with an iframe.

## Features

- Responsive launcher grid with 6 / 3 / 1 columns across large, medium, and smallest viewports.
- Collapsed-by-default drawer with a Home action and optional expanded labels.
- Shared manifest source for both drawer and tile rendering.
- Development mode uses a static manifest fixture.
- Production mode fetches `/apps` from a real backend through the container's nginx proxy.
- Docker image build and GitHub Actions CI for tests, app build, image build, and Docker Hub publish.

## Development

Install dependencies and start the Vite dev server:

```sh
npm ci
npm run dev
```

Development loads app data from [public/dev-apps.json](/workspaces/kube-app-manager-webc/public/dev-apps.json).

## Testing

Run the automated tests:

```sh
npm test
```

Test the Helm ingress rules locally (Helm 3, no cluster required):

```sh
helm plugin install https://github.com/helm-unittest/helm-unittest.git --version 1.3.0
helm unittest --strict helm/kube-app-manager-webc
```

Build the production bundle locally:

```sh
npm run build
```

## Production Backend Contract

Production does not use the static development manifest. The frontend fetches `/apps`, and the container's nginx config proxies that request to a real backend endpoint defined by `APPS_BACKEND_URL`.

The endpoint returns an array of apps. Each app must have string fields `name`, `description`, `url`, `icon`, and `slug`. The slug sets the app's path in the launcher (for example, `pastebin` opens at `/pastebin`).

Set `APPS_BACKEND_URL` to the full manifest endpoint exposed by your backend, for example:

```text
https://backend.example.com/apps
```

If `APPS_BACKEND_URL` is missing, the container exits on startup.

## Docker

Build the image:

```sh
docker build -t hocikto19/kube-app-manager-webc:local .
```

Run it against a real backend endpoint:

```sh
docker run --rm -p 8080:80 \
  -e APPS_BACKEND_URL=https://backend.example.com/apps \
  hocikto19/kube-app-manager-webc:local
```

The application will then be available at `http://localhost:8080` and nginx will proxy `/apps` to the configured backend endpoint.

## GitHub Actions

The workflow in [.github/workflows/ci.yml](/workspaces/kube-app-manager-webc/.github/workflows/ci.yml) does the following:

- Runs the app tests, production build, and Helm ingress tests on pull requests and pushes.
- Builds the Docker image on pull requests and pushes.
- Pushes Docker image tags for `hocikto19/kube-app-manager-webc` on pushes to `main`.

Required repository secret:

- `DOCKER_PAT`: Docker Hub personal access token for the `hocikto19` account.

## Helm

The Helm chart lives in [helm/kube-app-manager-webc](/workspaces/kube-app-manager-webc/helm/kube-app-manager-webc).

The main values you will set are:

- `ingress.host`: the public host where Traefik should route the app.
- `ingress.httpOnly`: set to `true` to serve the app on the HTTP entry point without TLS or an HTTPS redirect. The default is `false`.
- `appsBackendUrl`: the real backend `/apps` endpoint. If you leave this empty, the chart derives `https://<ingress.host>/apps` automatically so the backend stays aligned with the host.

Example install:

```sh
helm upgrade --install kube-app-manager-webc helm/kube-app-manager-webc \
  --set ingress.host=kovko.top \
  --set appsBackendUrl=https://kovko.top/apps
```

### cert-manager with Traefik IngressRoute

Because this chart uses Traefik `IngressRoute` CRDs, cert-manager integration is done through a `Certificate` resource in the chart, not ingress-shim annotations.

Enable it by setting:

- `ingress.tls.enabled=true`
- `ingress.tls.secretName=<your-tls-secret>`
- `certManager.enabled=true`
- `certManager.issuerRef.name=<your-issuer-or-clusterissuer-name>`

Example:

```sh
helm upgrade --install kube-app-manager-webc helm/kube-app-manager-webc \
  -f kovkotop-values.yaml
```

## Important Files

- [src/app-shell.ts](/workspaces/kube-app-manager-webc/src/app-shell.ts): main Lit shell component.
- [src/apps-manifest.ts](/workspaces/kube-app-manager-webc/src/apps-manifest.ts): manifest path selection, loading, and validation.
- [public/dev-apps.json](/workspaces/kube-app-manager-webc/public/dev-apps.json): development fixture manifest.
- [nginx/default.conf.template](/workspaces/kube-app-manager-webc/nginx/default.conf.template): production nginx template with backend proxy.
- [docker-entrypoint.d/40-require-apps-backend-url.sh](/workspaces/kube-app-manager-webc/docker-entrypoint.d/40-require-apps-backend-url.sh): startup guard requiring a real backend endpoint.
- [helm/kube-app-manager-webc](/workspaces/kube-app-manager-webc/helm/kube-app-manager-webc): Helm chart with Deployment, Service, and Traefik Ingress.