# syntax=docker/dockerfile:1

# ---------- Stage 1: build the jar with Maven ----------
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build
COPY pom.xml .
COPY src ./src
# The cache mount keeps downloaded libraries between builds. Tests run in CI, not here.
RUN --mount=type=cache,id=m2-employee-service,target=/root/.m2 \
    mvn -B -DskipTests package

# ---------- Stage 2: run it on a small Java runtime (no Maven, no source code) ----------
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

# A normal user: if someone breaks into the app, they are not root in the container
RUN addgroup -S app && adduser -S app -G app \
    && mkdir uploads && chown app:app uploads
COPY --from=build /build/target/*.jar app.jar
USER app

EXPOSE 8082

# Also checks the database and Redis. 503 or no answer = unhealthy
HEALTHCHECK --interval=10s --timeout=5s --start-period=90s --retries=5 \
    CMD wget -q -O /dev/null http://127.0.0.1:8082/actuator/health || exit 1

ENTRYPOINT ["java", "-jar", "app.jar"]
