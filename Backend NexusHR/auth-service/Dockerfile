# syntax=docker/dockerfile:1

# ---------- Stage 1: build the jar with Maven ----------
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build
COPY pom.xml .
COPY src ./src
# The cache mount keeps downloaded libraries between builds. Tests run in CI, not here.
RUN --mount=type=cache,id=m2-auth-service,target=/root/.m2 \
    mvn -B -DskipTests package

# ---------- Stage 2: run it on a small Java runtime (no Maven, no source code) ----------
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

# A normal user: if someone breaks into the app, they are not root in the container
RUN addgroup -S app && adduser -S app -G app
COPY --from=build /build/target/*.jar app.jar
USER app

EXPOSE 8081

# auth-service protects /actuator/health, so without a token it answers 401.
# 401 still proves the app has started (it cannot start without the database).
HEALTHCHECK --interval=10s --timeout=5s --start-period=90s --retries=5 \
    CMD wget -S -O /dev/null http://127.0.0.1:8081/actuator/health 2>&1 | grep -qE 'HTTP/1.1 (200|401)' || exit 1

ENTRYPOINT ["java", "-jar", "app.jar"]
