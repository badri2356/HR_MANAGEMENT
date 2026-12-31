{{/* Small reusable pieces. Usage: {{ include "nexushr.labels" "api-gateway" | nindent 4 }} */}}

{{- define "nexushr.labels" -}}
app.kubernetes.io/part-of: nexushr
app.kubernetes.io/name: {{ . }}
{{- end }}

{{/* The address of the website, e.g. https://hr.example.com */}}
{{- define "nexushr.url" -}}
{{ if .Values.ingress.tlsSecretName }}https{{ else }}http{{ end }}://{{ .Values.ingress.host }}
{{- end }}

{{/* One environment variable from the Secret. Usage: include "nexushr.secretEnv" (list $ "DB_PASSWORD" "POSTGRES_PASSWORD") */}}
{{- define "nexushr.secretEnv" -}}
- name: {{ index . 1 }}
  valueFrom:
    secretKeyRef:
      name: {{ (index . 0).Values.secretName }}
      key: {{ index . 2 }}
{{- end }}

{{/* Settings all three Java services need */}}
{{- define "nexushr.javaEnv" -}}
# Heap = 60% of the memory limit (Java's default is only 25%)
- name: JAVA_TOOL_OPTIONS
  value: "-XX:MaxRAMPercentage=60"
- name: SPRING_DATA_REDIS_HOST
  value: redis
- name: SPRING_DATA_REDIS_PORT
  value: "6379"
{{ include "nexushr.secretEnv" (list . "SPRING_DATA_REDIS_PASSWORD" "REDIS_PASSWORD") }}
# Redis is optional for the app, so Redis being down must not make the pods "not ready"
- name: MANAGEMENT_HEALTH_REDIS_ENABLED
  value: "false"
{{- if .Values.monitoring.appMetrics }}
# Needed for the "95% of requests are faster than" graph
- name: MANAGEMENT_METRICS_DISTRIBUTION_PERCENTILESHISTOGRAM_HTTP_SERVER_REQUESTS
  value: "true"
{{- end }}
{{- end }}

{{/* Settings of the two services with a database (auth-service and employee-service) */}}
{{- define "nexushr.databaseEnv" -}}
- name: DB_USERNAME
  value: {{ .Values.postgres.user | quote }}
{{ include "nexushr.secretEnv" (list . "DB_PASSWORD" "POSTGRES_PASSWORD") }}
{{ include "nexushr.secretEnv" (list . "JWT_SECRET" "JWT_SECRET") }}
- name: MAIL_HOST
  value: {{ .Values.mail.host | quote }}
- name: MAIL_PORT
  value: {{ .Values.mail.port | quote }}
- name: MAIL_USERNAME
  valueFrom:
    secretKeyRef: { name: {{ .Values.secretName }}, key: MAIL_USERNAME, optional: true }
- name: MAIL_PASSWORD
  valueFrom:
    secretKeyRef: { name: {{ .Values.secretName }}, key: MAIL_PASSWORD, optional: true }
- name: MANAGEMENT_HEALTH_MAIL_ENABLED
  value: "false"
# Production settings
- name: SWAGGER_ENABLED
  value: "false"
- name: SHOW_SQL
  value: "false"
- name: ERROR_INCLUDE_MESSAGE
  value: "never"
{{- end }}

{{/* Waits for Postgres, so the Java services don't crash and restart on the first install */}}
{{- define "nexushr.waitForPostgres" -}}
- name: wait-for-postgres
  image: {{ .Values.postgres.image }}
  command: [ "sh", "-c", "until pg_isready -q -h postgres -U {{ .Values.postgres.user }}; do sleep 2; done" ]
  securityContext:
    {{- include "nexushr.containerSecurity" . | nindent 4 }}
{{- end }}

{{/* Rules for every app container: no root, no extra rights */}}
{{- define "nexushr.containerSecurity" -}}
allowPrivilegeEscalation: false
capabilities: { drop: [ ALL ] }
{{- end }}

{{/* Lets Prometheus find the pods of the Java services */}}
{{- define "nexushr.scrape" -}}
{{- if and .Values.monitoring.enabled .Values.monitoring.appMetrics }}
annotations:
  prometheus.io/scrape: "true"
{{- end }}
{{- end }}

{{/* Usage: include "nexushr.hpa" (list "api-gateway" .Values.gateway.autoscaling) */}}
{{- define "nexushr.hpa" -}}
{{- $name := index . 0 }}{{- $a := index . 1 }}
{{- if $a.enabled }}
---
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: {{ $name }}
  labels:
    {{- include "nexushr.labels" $name | nindent 4 }}
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: {{ $name }} }
  minReplicas: {{ $a.min }}
  maxReplicas: {{ $a.max }}
  metrics:
    - type: Resource
      resource:
        name: cpu
        target: { type: Utilization, averageUtilization: {{ $a.targetCPU }} }
  behavior:
    # A Java service uses a lot of CPU while starting. Add one pod a minute, so that is not seen as real traffic
    scaleUp:
      stabilizationWindowSeconds: 60
      policies: [ { type: Pods, value: 1, periodSeconds: 60 } ]
{{- end }}
{{- end }}
