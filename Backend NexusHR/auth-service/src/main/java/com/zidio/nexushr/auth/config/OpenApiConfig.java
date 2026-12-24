package com.zidio.nexushr.auth.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

// Swagger UI: /swagger-ui/index.html, OpenAPI JSON: /v3/api-docs
@Configuration
public class OpenApiConfig {

    private static final String BEARER = "bearerAuth";

    @Bean
    public OpenAPI nexusHrOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("NexusHR - Auth Service API")
                        .version("1.0")
                        .description("Authentication, registration, JWT tokens, password management, users, roles and permissions."))
                // "Authorize" button: paste the access token, Swagger sends "Authorization: Bearer <token>"
                .components(new Components()
                        .addSecuritySchemes(BEARER,
                                new SecurityScheme()
                                        .type(SecurityScheme.Type.HTTP)
                                        .scheme("bearer")
                                        .bearerFormat("JWT")))
                // Every endpoint needs the token, except those marked with an empty @SecurityRequirements
                .addSecurityItem(
                        new SecurityRequirement().addList(BEARER));
    }
}
