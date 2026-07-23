# Migration Notes: ELK to LGTM Stack

## What Was Migrated

The ELK (Elasticsearch, Logstash, Kibana) stack has been replaced by the LGTM (Loki, Grafana, Tempo, Mimir) stack.

### Changes Made

1. **api-builder-plugin-elk-solution-utils** - Removed ES client dependency
   - Removed `ElasticsearchClient` import
   - Removed functions: `createIndices`, `updateRolloverAlias`, `setupILMRententionPeriod`
   - Kept utility functions: `getIndexConfig`, `getIndicesForLogtype`, `getPayloadFilename`, `getHostname`

2. **KPI Flows Disabled**
   - `flows/IndexAPI-ManagementKPIs.json` - Disabled (was writing to ES)
   - `flows/IndexSingleAPI-ManagerKPIs.json` - Disabled (was writing to ES)
   - KPI storage needs a separate LGTM-compatible solution

3. **Authorization Plugin** - No changes needed
   - Uses query DSL objects (not ES client) - compatible with any backend

## Directories Safe to Remove After Migration

These directories contain ELK stack components no longer needed with LGTM:

```
elasticsearch/     # ES data volumes and config
logstash/          # Logstash pipelines and config
filebeat/          # Filebeat config (replaced by Alloy/Promtail)
metricbeat/        # Metricbeat config (replaced by Alloy)
kibana/            # Kibana dashboards (replaced by Grafana)
apm/               # APM server (replaced by Tempo)
```

**Before removing**: Export any custom Kibana dashboards, ES index templates, or ILM policies you want to keep.

## How to Run the New LGTM Stack

```bash
# Start LGTM stack
docker compose -f docker-compose-lgtm.yml up -d

# Verify services
docker compose ps

# Access Grafana
open http://localhost:3000
```

### Service Endpoints

| Service   | Port  | Purpose                    |
|-----------|-------|----------------------------|
| Loki      | 3100  | Log aggregation            |
| Grafana   | 3000  | Visualization & dashboards |
| Tempo     | 3200  | Distributed tracing        |
| Mimir     | 9009  | Metrics storage            |
| Alloy     | 12345 | Telemetry collector        |

## Breaking Changes

1. **KPI Indexing Disabled** - Management KPIs are no longer indexed. If you need KPI tracking, implement a custom solution using Loki/Mimir.

2. **Query Syntax Changed** - LogQL (Loki) and TraceQL (Tempo) replace Elasticsearch Query DSL. Existing ES queries won't work.

3. **Dashboard Migration Required** - Kibana dashboards don't transfer to Grafana. Recreate using Grafana's query editors.

4. **Index Patterns Removed** - ES index patterns (e.g., `apigw-*`) are replaced by Loki labels and stream selectors.

5. **ILM Policies Not Applicable** - ES ILM is replaced by Loki/Mimir compaction and retention configs.

## Remaining Elasticsearch References

These files still contain ES references (mostly in comments/docs, not functional code):

- `conf/default.js` - References `elasticsearch_config/index_config.json` path
- `custom_flow_nodes/api-builder-plugin-authorization/` - Uses `elasticQuery` parameter name (query DSL format, not ES-specific)
- `custom_flow_nodes/api-builder-plugin-axway-api-management/` - Documentation references to ES index templates
- Various test files - ES query examples in test fixtures

These are safe to leave as-is or update incrementally.
