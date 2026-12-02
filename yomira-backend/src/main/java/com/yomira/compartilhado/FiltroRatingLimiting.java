package com.yomira.compartilhado;

import java.io.IOException;
import java.time.Duration;

import org.springframework.http.MediaType;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

class FiltroRatingLimiting extends OncePerRequestFilter {

    private final StringRedisTemplate redisTemplate;
    private final boolean ativo;
    private final long limitePorMinuto;

    FiltroRatingLimiting(StringRedisTemplate redisTemplate, boolean ativo, long limitePorMinuto) {
        this.redisTemplate = redisTemplate;
        this.ativo = ativo;
        this.limitePorMinuto = limitePorMinuto;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        if (!ativo || "/actuator/health".equals(request.getRequestURL())) {
            filterChain.doFilter(request, response);
            return;
        }

        String chave = "yomira:ratelimit" + request.getRemoteAddr();
        Long contador = redisTemplate.opsForValue().increment(chave);

        if (contador != null && contador == 1L) {
            redisTemplate.expire(chave, Duration.ofMinutes(1));
        }

        if (contador != null && contador > limitePorMinuto) {
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
            response.getWriter().write("""
                        {
                            "title": "Muitas requisições",
                            "status": 429,
                            "detail": "Limite de requisições por minuto excedido. Tente novamente em instantes"
                        }
                    """);
            return;
        }
        filterChain.doFilter(request, response);
    }

}
