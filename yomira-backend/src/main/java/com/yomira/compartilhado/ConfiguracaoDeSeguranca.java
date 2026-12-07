package com.yomira.compartilhado;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import com.yomira.administracao.AdministracaoServico;
import com.yomira.administracao.FiltroModoPlataforma;
import com.yomira.identidade.FiltroAutenticacaoJwt;

import org.springframework.beans.factory.annotation.Value;

@Configuration
@EnableWebSecurity
public class ConfiguracaoDeSeguranca {

        private static final int CUSTO_BCRYPT = 12;

        @Bean
        public PasswordEncoder passwordEncoder() {
                return new BCryptPasswordEncoder(CUSTO_BCRYPT);
        }

        @Bean
        public SecurityFilterChain securityFilterChain(
                        HttpSecurity http,
                        FiltroAutenticacaoJwt filtroAutenticacaoJwt,
                        AdministracaoServico administracaoServico,
                        StringRedisTemplate redisTemplate,
                        @Value("${yomira.seguranca.rate-limit.ativo:true}") boolean rateLimitAtivo,
                        @Value("${yomira.seguranca.rate-limit.requisicoes-por-minuto:120}") long limitePorMinuto,
                        @Value("${yomira.seguranca.rate-limit.requisicoes-por-minuto-equipe:600}") long limitePorMinutoEquipe)
                        throws Exception {
                http.csrf(csrf -> csrf.disable())
                                .sessionManagement(
                                                sessao -> sessao.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                                .authorizeHttpRequests(
                                                autorizacao -> autorizacao
                                                                .requestMatchers(HttpMethod.GET, "/actuator/health")
                                                                .permitAll()
                                                                .requestMatchers(HttpMethod.GET, "/actuator/metrics",
                                                                                "/actuator/metrics/**")
                                                                .hasRole("ADMINISTRADOR")
                                                                .requestMatchers(HttpMethod.POST,
                                                                                "/api/v1/identidade/usuario")
                                                                .permitAll()
                                                                .requestMatchers(HttpMethod.POST,
                                                                                "/api/v1/identidade/usuario/login")
                                                                .permitAll()
                                                                // Regras RBAC do módulo de Catálogo
                                                                .requestMatchers(HttpMethod.GET,
                                                                                "/api/v1/catalogo/obras",
                                                                                "/api/v1/catalogo/obras/**")
                                                                .permitAll()
                                                                .requestMatchers(HttpMethod.PATCH,
                                                                                "/api/v1/catalogo/obras/*/capa")
                                                                .hasAnyRole("UPLOADER", "MODERADOR", "ADMINISTRADOR")
                                                                .requestMatchers(HttpMethod.PATCH,
                                                                                "/api/v1/catalogo/obras/*/desativar",
                                                                                "/api/v1/catalogo/obras/*/reativar")
                                                                .hasAnyRole("MODERADOR", "ADMINISTRADOR")
                                                                .requestMatchers(HttpMethod.PUT,
                                                                                "/api/v1/catalogo/obras/*/capa")
                                                                .hasAnyRole("MODERADOR", "ADMINISTRADOR")
                                                                .requestMatchers(HttpMethod.POST,
                                                                                "/api/v1/catalogo/obras/generos")
                                                                .hasAnyRole("MODERADOR", "ADMINISTRADOR")
                                                                .requestMatchers(HttpMethod.POST,
                                                                                "/api/v1/catalogo/obras")
                                                                .hasAnyRole("UPLOADER", "MODERADOR", "ADMINISTRADOR")
                                                                .requestMatchers(HttpMethod.PUT,
                                                                                "/api/v1/catalogo/obras/*/generos")
                                                                .hasAnyRole("UPLOADER", "MODERADOR", "ADMINISTRADOR")
                                                                .requestMatchers(HttpMethod.PUT,
                                                                                "/api/v1/catalogo/obras/**")
                                                                .hasAnyRole("MODERADOR", "ADMINISTRADOR")
                                                                .requestMatchers(HttpMethod.DELETE,
                                                                                "/api/v1/catalogo/obras/*")
                                                                .hasRole("ADMINISTRADOR")
                                                                // Regras RBAC do Módulo de Capítulos (rotas exclusivas
                                                                // da Moderação primeiro!)
                                                                .requestMatchers(HttpMethod.PATCH,
                                                                                "/api/v1/capitulos/*/paginas/*")
                                                                .hasAnyRole("MODERADOR", "ADMINISTRADOR")
                                                                .requestMatchers(HttpMethod.DELETE,
                                                                                "/api/v1/capitulos/*/paginas",
                                                                                "/api/v1/capitulos/*/paginas/*")
                                                                .hasAnyRole("MODERADOR", "ADMINISTRADOR")
                                                                .requestMatchers(HttpMethod.POST,
                                                                                "/api/v1/capitulos/*/paginas")
                                                                .hasAnyRole("MODERADOR", "ADMINISTRADOR")
                                                                .requestMatchers(HttpMethod.PUT,
                                                                                "/api/v1/capitulos/*/paginas/moderacao")
                                                                .hasAnyRole("MODERADOR", "ADMINISTRADOR")
                                                                .requestMatchers(HttpMethod.POST,
                                                                                "/api/v1/capitulos/**")
                                                                .hasAnyRole("UPLOADER", "MODERADOR", "ADMINISTRADOR")
                                                                .requestMatchers(HttpMethod.PUT, "/api/v1/capitulos/**")
                                                                .hasAnyRole("UPLOADER", "MODERADOR", "ADMINISTRADOR")
                                                                // Regras RBAC do Módulo de Administração (rotas
                                                                // exclusivas de ADMINISTRADOR
                                                                // primeiro!)
                                                                .requestMatchers(HttpMethod.PUT,
                                                                                "/api/v1/administracao/modo-plataforma")
                                                                .hasRole("ADMINISTRADOR")
                                                                .requestMatchers(HttpMethod.PATCH,
                                                                                "/api/v1/administracao/usuarios/*/papel")
                                                                .hasRole("ADMINISTRADOR")
                                                                .requestMatchers(HttpMethod.PATCH,
                                                                                "/api/v1/administracao/usuarios/*/apoio")
                                                                .hasRole("ADMINISTRADOR")
                                                                .requestMatchers(HttpMethod.GET,
                                                                                "/api/v1/administracao/auditoria")
                                                                .hasRole("ADMINISTRADOR")
                                                                .requestMatchers("/api/v1/administracao/**")
                                                                .hasAnyRole("MODERADOR", "ADMINISTRADOR")
                                                                .anyRequest()
                                                                .authenticated())
                                .addFilterBefore(filtroAutenticacaoJwt, UsernamePasswordAuthenticationFilter.class)
                                .addFilterAfter(
                                                new FiltroRatingLimiting(redisTemplate, rateLimitAtivo,
                                                                limitePorMinuto, limitePorMinutoEquipe),
                                                FiltroAutenticacaoJwt.class)
                                .addFilterAfter(new FiltroModoPlataforma(administracaoServico),
                                                FiltroAutenticacaoJwt.class);
                return http.build();
        }
}
