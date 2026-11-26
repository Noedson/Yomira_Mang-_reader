package com.yomira.compartilhado;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

import com.yomira.identidade.FiltroAutenticacaoJwt;

@Configuration
@EnableWebSecurity
public class ConfiguracaoDeSeguranca {

    private static final int CUSTO_BCRYPT = 12;

    /**
     * Define o algoritmo de hashing unidirecionl de senhas da plataforma
     * BCrypt com fator de custo 12 para Salt criptográfico aletório por senha
     **/

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(CUSTO_BCRYPT);
    }

    /**
     * Define a corrente de filtros de segurança do HTTP (Statelass e
     * Deny-by-Default)
     */

    @Bean
    public SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            FiltroAutenticacaoJwt filtroAutenticacaoJwt) throws Exception {
        http.csrf(csrf -> csrf.disable())
                .sessionManagement(sessao -> sessao.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(
                        autorizacao -> autorizacao.requestMatchers(HttpMethod.GET, "/actuator/health").permitAll()
                                .requestMatchers(HttpMethod.POST, "/api/v1/identidade/usuario").permitAll()
                                .requestMatchers(HttpMethod.POST, "/api/v1/identidade/usuario/login").permitAll()
                                // Regras RBCA do módulo de Catálogo
                                .requestMatchers(HttpMethod.GET, "/api/v1/catalogo/obras", "/api/v1/catalogo/obras/**")
                                .permitAll()
                                .requestMatchers(HttpMethod.PATCH, "/api/v1/catalogo/obras/*/capa")
                                .hasAnyRole("UPLOADER", "MODERADOR", "ADMINISTRADOR")
                                .requestMatchers(HttpMethod.POST, "/api/v1/catalogo/obras/generos")
                                .hasAnyRole("MODERADOR", "ADMINISTRADOR")
                                .requestMatchers(HttpMethod.POST, "/api/v1/catalogo/obras")
                                .hasAnyRole("UPLOADER", "MODERADOR", "ADMINISTRADOR")
                                .requestMatchers(HttpMethod.PUT, "/api/v1/catalogo/obras/*/generos")
                                .hasAnyRole("UPLOADER", "MODERADOR", "ADMINISTRADOR")
                                .requestMatchers(HttpMethod.PUT, "/api/v1/catalogo/obras/**")
                                .hasAnyRole("MODERADOR", "ADMINISTRADOR")
                                // Regras RBCA do Módulo de Capitulos (Leitura GET exige Atenticação por Padrão
                                // via AnyRequest)
                                .requestMatchers(HttpMethod.POST, "/api/v1/capitulos/**")
                                .hasAnyRole("UPLOADER", "MODERADOR", "ADMINISTRADOR")
                                .requestMatchers(HttpMethod.PUT, "/api/v1/capitulos/**")
                                .hasAnyRole("UPLOADER", "MODERADOR", "ADMINISTRADOR")
                                .anyRequest()
                                .authenticated())
                .addFilterBefore(filtroAutenticacaoJwt, UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }
}
