package com.yomira.identidade;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import com.auth0.jwt.JWT;
import com.auth0.jwt.algorithms.Algorithm;
import com.auth0.jwt.interfaces.DecodedJWT;

@Service
public class TokenJwtServico {

    private static final String EMISSOR = "yomira-api";
    private static final int TAMANHO_MINIMO_SEGREDO_BYTE = 32;

    private final Algorithm algoritmo;
    private final long expiracaoSegundos;

    TokenJwtServico(
            @Value("${yomira.seguranca.jwt.segredo}") String segredo,
            @Value("${yomira.seguranca.jwt.expiracao-segundos:1800}") long expiracaoSegundo) {
        if (segredo == null || segredo.getBytes(StandardCharsets.UTF_8).length < TAMANHO_MINIMO_SEGREDO_BYTE) {
            throw new IllegalArgumentException("O Segredo JWT dever ter pelo menos 32 caracteres para segurança");
        }

        this.algoritmo = Algorithm.HMAC256(segredo);
        this.expiracaoSegundos = expiracaoSegundo;
    }

    public String gerarToken(Usuario usuario) {
        Instant agora = Instant.now();
        Instant expiracao = agora.plusSeconds(expiracaoSegundos);

        return JWT.create()
                .withIssuer(EMISSOR)
                .withSubject(usuario.getId().toString())
                .withClaim("papel", usuario.getPapel().name())
                .withIssuedAt(agora)
                .withExpiresAt(expiracao)
                .sign(algoritmo);
    }

    public UUID validarTokenEExtraiUsuario(String token) {
        DecodedJWT jwtDecodificado = JWT.require(algoritmo)
                .withIssuer(EMISSOR)
                .build()
                .verify(token);

        return UUID.fromString(jwtDecodificado.getSubject());
    }

    public long getExpiracaoSegundos() {
        return expiracaoSegundos;
    }

}
