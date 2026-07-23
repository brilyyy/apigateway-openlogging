## Development Guide

### Create a Release

1. Merge develop into master
2. Bump version numbers:
   - `helm/Chart.yaml` — version and appVersion
   - `helm/values.yaml` — API-Builder imageTag
   - `docker-compose.yml` — API-Builder image tag
   - `apibuilder4elastic/package.json` — version
   - `CHANGELOG.md` — release version and date
3. Create a GitHub release with tag (e.g. `v5.0.0`)

### Run Tests

```bash
cd apibuilder4elastic
npm install
npm test
```

### Local Development

Start individual LGTM components for testing:

```bash
# Start Loki only
docker compose -f loki/docker-compose.loki.yml up -d

# Start Grafana only
docker compose -f grafana/docker-compose.grafana.yml up -d

# Start full stack
docker compose -f loki/docker-compose.loki.yml \
  -f grafana/docker-compose.grafana.yml \
  -f mimir/docker-compose.mimir.yml \
  -f tempo/docker-compose.tempo.yml \
  -f prometheus/docker-compose.prometheus.yml \
  -f alloy/docker-compose.alloy.yml \
  -f docker-compose.yml up -d
```

### Alloy Development

Alloy config is at `alloy/config.alloy`. Test changes:

```bash
# Validate config
docker exec alloy alloy fmt /etc/alloy/config.alloy

# Restart with new config
docker compose -f alloy/docker-compose.alloy.yml restart
```

### Loki Query Testing

Test LogQL queries directly:

```bash
# Get all labels
curl http://localhost:3100/loki/api/v1/labels

# Query recent traffic
curl -G http://localhost:3100/loki/api/v1/query_range \
  --data-urlencode 'query={job="apigw/opentraffic"}' \
  --data-urlencode 'limit=10'
```

### Grafana Dashboard Development

1. Open Grafana at http://localhost:3000
2. Edit dashboards in the UI
3. Export JSON and save to `grafana/dashboards/`
4. Dashboards auto-provision on restart
