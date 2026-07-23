# Migration Notes: ELK to LGTM Stack

## What Changed

The ELK stack (Elasticsearch, Logstash, Kibana, Filebeat, Metricbeat, APM) has been
replaced by the Grafana LGTM stack (Loki, Grafana, Tempo, Mimir, Prometheus, Alloy).

### Component Mapping

| ELK Component | LGTM Replacement | Notes |
|---|---|---|
| Elasticsearch | Loki (logs) + Mimir (metrics) | Loki for log storage, Mimir for metrics |
| Logstash | Alloy | Enrichment moved to Alloy (GeoIP) + API-Builder (query-time) |
| Filebeat | Alloy | Direct log shipping to Loki |
| Kibana | Grafana | Auto-provisioned datasources and dashboards |
| Metricbeat | Prometheus + Mimir | Alloy generates metrics, Prometheus scrapes them |
| APM Server | Tempo | OpenTelemetry traces from API-Builder |
| Memcached | (removed) | No longer needed — enrichment at query time |

### API-Builder Changes

- **New plugin**: `api-builder-plugin-loki` replaces `@axway-api-builder-ext/api-builder-plugin-fn-elasticsearch`
- **Flow rewrites**: All traffic monitor flows (search, getinfo, circuitpath, trace, payload) query Loki via LogQL
- **Enrichment**: API-Manager lookups happen at query time instead of ingest time
- **Tracing**: OpenTelemetry SDK replaces `elastic-apm-node`
- **Removed**: ES index setup flows, KPI indexing flows

### Alloy Changes

Expanded from simple log shipping to full enrichment:
- JSON parsing for all 4 log types (opentraffic, trace, events, audit)
- GeoIP enrichment for client IP addresses
- Structured metadata for high-cardinality fields (correlationId, path, org, app)
- Label extraction for low-cardinality fields (protocol, status, method)
- Prometheus metrics generation from log data

## Directories Safe to Remove

After confirming the new stack works:

```
elasticsearch/     # ES config, scripts, data volumes
logstash/          # Logstash pipelines and config
filebeat/          # Filebeat config
metricbeat/        # Metricbeat config and dashboards
kibana/            # Kibana config and dashboards
apm/               # APM server config
```

**Before removing**: Export any custom Kibana dashboards you want to keep.

## How to Run the New Stack

```bash
# 1. Create network
docker network create lgtm

# 2. Configure
cp env-sample .env
vi .env

# 3. Start
docker compose -f loki/docker-compose.loki.yml \
  -f grafana/docker-compose.grafana.yml \
  -f mimir/docker-compose.mimir.yml \
  -f tempo/docker-compose.tempo.yml \
  -f prometheus/docker-compose.prometheus.yml \
  -f alloy/docker-compose.alloy.yml \
  -f docker-compose.yml up -d
```

### Service Endpoints

| Service | Port | URL |
|---|---|---|
| Loki | 3100 | http://localhost:3100 |
| Grafana | 3000 | http://localhost:3000 |
| Mimir | 9009 | http://localhost:9009 |
| Tempo | 3200 | http://localhost:3200 |
| Prometheus | 9090 | http://localhost:9090 |
| Alloy | 12345 | http://localhost:12345 |
| API-Builder | 8443 | https://localhost:8443 |

## Breaking Changes

1. **KPI Indexing Disabled** — Management KPIs are no longer indexed automatically.
   Implement using Loki/Mimir if needed.

2. **Query Syntax** — LogQL replaces Elasticsearch Query DSL.
   Existing ES queries don't work.

3. **Dashboard Migration** — Kibana dashboards don't transfer to Grafana.
   Recreate using Grafana query editors.

4. **Enrichment Timing** — API-Manager enrichment moved from ingest time (Logstash)
   to query time (API-Builder). May add slight latency to Traffic Monitor queries.

5. **ILM Removed** — ES ILM policies replaced by Loki/Mimir compaction and retention.

## Remaining References

These files still contain ELK references (mostly in comments/docs, not functional code):
- `conf/default.js` — config path reference
- Authorization plugin — uses `elasticQuery` parameter name (query format, not ES-specific)
- Test files — ES query examples in fixtures

These are safe to leave or update incrementally.
