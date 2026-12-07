package com.yomira.compartilhado;

import java.io.IOException;
import java.time.Duration;

import org.springframework.security.core.Authentication;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import com.yomira.identidade.PapelUsuario;
import com.yomira.identidade.Usuario;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

class FiltroRatingLimiting extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(FiltroRatingLimiting.class);

    private final StringRedisTemplate redisTemplate;
    private final boolean ativo;
    private final long limitePorMinuto;
    private final long limitePorMinutoEquipe;

    FiltroRatingLimiting(StringRedisTemplate redisTemplate, boolean ativo, long limitePorMinuto,
            long limitePorMinutoEquipe) {
        this.redisTemplate = redisTemplate;
        this.ativo = ativo;
        this.limitePorMinuto = limitePorMinuto;
        this.limitePorMinutoEquipe = limitePorMinutoEquipe;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        if (!ativo || "/actuator/health".equals(request.getRequestURI())) {
            filterChain.doFilter(request, response);
            return;
        }

        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String chave;
        long limiteAplicavel;

        if (auth != null && auth.getPrincipal() instanceof Usuario usuario) {
            chave = "yomira:ratelimit:usuario:" + usuario.getId();
            limiteAplicavel = (usuario.getPapel() == PapelUsuario.LEITOR)
                    ? limitePorMinuto
                    : limitePorMinutoEquipe;
        } else {
            chave = "yomira:ratelimit:ip:" + request.getRemoteAddr();
            limiteAplicavel = limitePorMinuto;
        }

        try {
            Long contador = redisTemplate.opsForValue().increment(chave);

            if (contador != null && contador == 1L) {
                redisTemplate.expire(chave, Duration.ofMinutes(1));
            }

            if (contador != null && contador > limiteAplicavel) {
                response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
                response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
                response.setCharacterEncoding("UTF-8");
                response.getWriter().write("""
                        {
                            "title": "Muitas requisições",
                            "status": 429,
                            "detail": "Limite de requisições por minuto excedido. Tente novamente em instantes."
                        }
                        """);
                return;
            }
        } catch (DataAccessException ex) {
            log.warn("Redis indisponível no controle de Rate Limiting; liberando requisição em modo degradado.", ex);
        }

        filterChain.doFilter(request, response);
    }

}