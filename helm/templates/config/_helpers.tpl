{{- define "certificates.fullname" -}}
{{ include "apim4elastic.fullname" . }}-certificates
{{- end }}

{{- define "certificates.name" -}}
{{ include "apim4elastic.name" . }}-certificates
{{- end }}

{{/*
Common labels
*/}}
{{- define "certificates.labels" -}}
helm.sh/chart: {{ include "apim4elastic.chart" . }}
{{ include "certificates.selectorLabels" . }}
{{- if .Chart.AppVersion }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
{{- end }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
{{- end }}

{{/*
Selector labels
*/}}
{{- define "certificates.selectorLabels" -}}
app.kubernetes.io/component: certificates
app.kubernetes.io/name: {{ include "apim4elastic.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- range $key, $value := .Values.certificates.labels }}
{{ $key }}: {{ $value | quote }}
{{- end }}
{{- end }}

{{/*
Generate required certificates
*/}}
{{- define "lgtm-apim.gen-certs" -}}
{{- $altNames := list "localhost" ( printf "%s-apibuilder4loki" (include "apim4lgtm.fullname" .) ) -}}
{{- $ca := genCA "lgtm-apim-ca" 365 -}}
{{- $cert := genSignedCert ( include "apim4lgtm.name" . ) nil $altNames 365 $ca -}}
ca.crt: {{ $ca.Cert | b64enc }}
apibuilder4loki.crt: {{ $cert.Cert | b64enc }}
apibuilder4loki.key: {{ $cert.Key | b64enc }}
{{- end -}}
