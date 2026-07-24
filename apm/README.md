# Application-Performance Monitoring for APIBuilder4Loki

With [Grafana Tempo](https://grafana.com/oss/tempo/) and OpenTelemetry, you can monitor the 
APIBuilder4Loki application performance. Traces are collected via the OpenTelemetry SDK and 
exported to Tempo for visualization in Grafana.

## Setup

APIBuilder4Loki is pre-configured to export traces to Tempo via OTLP gRPC.

### Docker-Compose

Traces are automatically exported when the Tempo container is running. Configure the Tempo endpoint 
in your `.env` file:

```
OTEL_EXPORTER_OTLP_ENDPOINT=http://tempo:4317
OTEL_SERVICE_NAME=apibuilder4loki
```

### Helm

In your `values.yaml`, the Tempo endpoint is configured globally:

```yaml
global:
  tempoUrl: "http://tempo:4314"
```

## Viewing Traces

1. Open Grafana at http://localhost:3000
2. Navigate to Explore → Tempo datasource
3. Search for service `apibuilder4loki`
4. View traces for API requests, Loki queries, and API-Manager lookups
