# Figma Make setup notes

## Bootstrap

Bootstrap is configured for the Spring Boot API and PostgreSQL:

- Java 21 and Maven are installed through mise.
- Maven Central is accessed through Google's public mirror because the default
  Maven Central domains return HTTP 403 in the sandbox.
- PostgreSQL runs with Docker host networking because bridge forwarding is
  disabled in the sandbox.
- The Figma-only development proxy maps `GET /` to the public
  `/actuator/health` endpoint. All other routes retain the application's
  existing security behavior.

## Deployment

This repository is a stateful Spring Boot API that requires a JVM runtime and
PostgreSQL. It does not produce a deployable static output directory, and it is
not the supported generated Payload/Next.js template.

Consequently:

- Deploy preview must use the verifier's explicit skip path.
- A `.figma/make/deploy` script was not generated. Passing the application JAR
  to the static adapter would verify a directory but publish a nonfunctional
  site. Production deployment requires a JVM/container hosting target plus a
  managed PostgreSQL service, which is outside the available Figma adapters.
