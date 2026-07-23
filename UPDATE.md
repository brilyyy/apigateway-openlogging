# How to Update

This document covers upgrading from one version to the next.

## General Approach

1. Download and extract the new release
2. Copy your `.env` file from the current installation
3. Copy your certificates from `config/certificates/`
4. Restart changed components

## Update from ELK to LGTM (v4.x → v5.0.0)

This is a **breaking change**. See [MIGRATION-NOTES.md](MIGRATION-NOTES.md) for full details.

### Key Changes

- Elasticsearch, Logstash, Kibana, Filebeat, Metricbeat, APM Server are **removed**
- Loki, Grafana, Mimir, Tempo, Prometheus, Alloy are **added**
- Memcached is **removed** (no longer needed)
- API-Builder queries Loki instead of Elasticsearch

### Migration Steps

1. **Back up** your current `.env` and any custom Kibana dashboards
2. **Copy** the new release files
3. **Update** `.env` using `env-sample` as reference:
   - Remove ES/Logstash/Kibana/Filebeat/APM parameters
   - Add Loki/Grafana/Mimir/Tempo parameters
4. **Start** the new LGTM stack:
   ```bash
   docker network create lgtm
   docker compose -f loki/docker-compose.loki.yml \
     -f grafana/docker-compose.grafana.yml \
     -f mimir/docker-compose.mimir.yml \
     -f tempo/docker-compose.tempo.yml \
     -f prometheus/docker-compose.prometheus.yml \
     -f alloy/docker-compose.alloy.yml \
     -f docker-compose.yml up -d
   ```
5. **Remove** old ELK containers and volumes (optional):
   ```bash
   docker compose -f elasticsearch/docker-compose.es01.yml down -v
   docker compose -f kibana/docker-compose.kibana.yml down -v
   ```

### Old Directories Safe to Remove

After confirming the new stack works:
```
elasticsearch/
logstash/
filebeat/
metricbeat/
kibana/
apm/
```

## Update within LGTM (v5.x)

### Components

| Component | Update Method |
|---|---|
| Loki | Update image tag in `loki/docker-compose.loki.yml` |
| Grafana | Update image tag in `grafana/docker-compose.grafana.yml` |
| Mimir | Update image tag in `mimir/docker-compose.mimir.yml` |
| Tempo | Update image tag in `tempo/docker-compose.tempo.yml` |
| Prometheus | Update image tag in `prometheus/docker-compose.prometheus.yml` |
| Alloy | Update image tag in `alloy/docker-compose.alloy.yml` |
| API-Builder | Update image tag in `docker-compose.yml` |

### Steps

1. Update image tags in the relevant compose files
2. Pull new images: `docker compose pull`
3. Restart: `docker compose up -d`

### Zero-Downtime Update

For production with multiple replicas:
1. Update one instance at a time
2. Wait for health checks to pass
3. Proceed to next instance

## Helm Update

```bash
cd helm
helm repo update
helm dep update
helm upgrade apim4lgtm . -n apim4lgtm
```
