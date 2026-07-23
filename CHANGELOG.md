# Changelog — Axway API-Management LGTM Stack

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](http://keepachangelog.com/)
and this project adheres to [Semantic Versioning](http://semver.org/).

## [5.0.0] - Unreleased

### BREAKING CHANGE — Full migration from ELK to LGTM stack

Replaced Elasticsearch, Logstash, Kibana, Filebeat, Metricbeat, and APM Server
with the Grafana LGTM stack (Loki, Grafana, Tempo, Mimir, Prometheus, Alloy).

### Added
- **Loki** for log storage with structured metadata support (schema v13)
- **Grafana** with auto-provisioned datasources (Loki, Mimir, Tempo) and dashboards
- **Mimir** for long-term Prometheus metrics storage
- **Tempo** for distributed tracing via OpenTelemetry
- **Prometheus** for metrics collection from Alloy and LGTM components
- **Alloy** enrichment config replacing Filebeat + Logstash:
  - GeoIP enrichment (`stage.geoip`)
  - Structured metadata for high-cardinality fields
  - JSON parsing and field extraction for all 4 log types
  - Prometheus metrics generation (`apigw_*`)
- New API-Builder plugin: `api-builder-plugin-loki` for querying Loki via LogQL
- Grafana dashboards:
  - API Gateway - Traffic Overview (request rates, durations, errors, system health)
  - API Gateway - Logs Explorer (traffic, traces, events, audit)
- Helm chart updated with Grafana Helm dependencies (loki, grafana, mimir, tempo)
- `MIGRATION-NOTES.md` documenting the ELK → LGTM migration

### Changed
- **API-Builder**: Replaced Elasticsearch plugin with Loki plugin
  - All traffic monitor flows rewritten to use LogQL queries
  - Enrichment (API-Manager lookup, application lookup) now at query time
  - Removed ES index setup flows (Loki manages its own storage)
  - Replaced `elastic-apm-node` with OpenTelemetry SDK for Tempo
- **Alloy**: Expanded to replace Filebeat + Logstash
  - Added GeoIP, structured metadata, JSON field flattening
  - Added Prometheus metrics export to Mimir
- **Helm chart**: `apim4elastic` → `apim4lgtm` (version 5.0.0)
  - Dependencies: Elastic Helm charts → Grafana Helm charts
  - Removed ES/Kibana/Logstash/Filebeat/APM templates
- **Docker Compose**: Removed Logstash + Memcached, added Loki + Grafana + Mimir + Tempo + Prometheus
- **env-sample**: Updated for LGTM configuration

### Removed
- Elasticsearch (all nodes, configs, scripts)
- Logstash (all 5 pipelines, configs, scripts)
- Filebeat (config, scripts)
- Kibana (config, scripts, dashboards)
- Metricbeat (config, scripts, dashboards)
- APM Server (config, scripts)
- Memcached (no longer needed — enrichment at query time)
- ES index setup flows (SetupElasticsearchIndex, SetupElasticsearchTransform)
- KPI indexing flows (disabled — needs LGTM-compatible solution)

### Fixed
- N/A (major version — full stack migration)

## [4.5.0] 2022-03-31

### Added
- `CACHE_API_PATHS` parameter for more efficient API-Ignore lookup caching
- `APPLICATION_LOOKUP_ENABLED` parameter to disable application lookup
- `IGNORE_API_LOOKUP_ENABLED` parameter to disable API-Ignore lookup

## [4.4.0] 2022-03-29

### Changed
- Wait 5 instead of 2 seconds before attaching ILM-Policy to Index-Template
- Updated API-Builder version and dependencies

### Added
- Support to cache APIs with Path-Parameter more efficiently (`CACHE_API_PATHS`)

## [4.3.0] 2022-03-11

### Added
- Geo-Location map of API-Requests
- Eventlog custom properties support (`EVENTLOG_CUSTOM_ATTR`)

### Changed
- OpenTraffic logs read from the last 12 hours only
- Updated Elastic-Stack to 7.17.1

## [4.2.0] 2022-02-15

### Added
- Status by API visualization in dashboards
- `API_MANAGER_ENABLED` parameter for running without API-Manager

### Fixed
- Helm-Chart boolean toggles quoting
- APIBuilder4Elastic certificate loading

## Previous versions

See git history for versions prior to 4.2.0.
