{{- define "apibuilder4loki.fullname" -}}
{{ include "apim4lgtm.fullname" . }}-apibuilder4loki
{{- end }}

{{- define "apibuilder4loki.name" -}}
{{ include "apim4lgtm.name" . }}-apibuilder4loki
{{- end }}

{{/*
Common labels
*/}}
{{- define "apibuilder4loki.labels" -}}
helm.sh/chart: {{ include "apim4lgtm.chart" . }}
{{ include "apibuilder4loki.selectorLabels" . }}
{{- if .Chart.AppVersion }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
{{- end }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
{{- end }}

{{/*
Selector labels
*/}}
{{- define "apibuilder4loki.selectorLabels" -}}
app.kubernetes.io/component: apibuilder4loki
app.kubernetes.io/name: {{ include "apim4lgtm.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- range $key, $value := .Values.apibuilder4loki.labels }}
{{ $key }}: {{ $value | quote }}
{{- end }}
{{- end }}