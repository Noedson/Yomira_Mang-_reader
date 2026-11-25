package com.yomira.identidade;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import com.auth0.jwt.exceptions.JWTVerificationException;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

@Component
public class FiltroAutenticacaoJwt extends OncePerRequestFilter {

    private static final String PREFIXO_BEARER = "Bearer ";

    private final TokenJwtServico tokenJwtServico;
    private final UsuarioRepositorio usuarioRepositorio;

    FiltroAutenticacaoJwt(TokenJwtServico tokenJwtServico, UsuarioRepositorio usuarioRepositorio) {
        this.tokenJwtServico = tokenJwtServico;
        this.usuarioRepositorio = usuarioRepositorio;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        String cabecalhoAutorizacao = request.getHeader("Authorization");

        if (cabecalhoAutorizacao != null && cabecalhoAutorizacao.startsWith(PREFIXO_BEARER)) {
            String token = cabecalhoAutorizacao.substring(PREFIXO_BEARER.length()).trim();

            try {
                UUID usuarioId = tokenJwtServico.validarTokenEExtraiUsuario(token);

                usuarioRepositorio.findById(usuarioId)
                        .filter(Usuario::isAtivo)
                        .ifPresent(usuario -> {
                            SimpleGrantedAuthority autoridade = new SimpleGrantedAuthority(
                                    "ROLE_" + usuario.getPapel().name());

                            UsernamePasswordAuthenticationToken autenticacao = new UsernamePasswordAuthenticationToken(
                                    usuario,
                                    null,
                                    List.of(autoridade));

                            SecurityContextHolder.getContext().setAuthentication(autenticacao);
                        });
            } catch (JWTVerificationException | IllegalArgumentException ex) {
                // Token inválido, expirado ou malformado: limpa o contexto para o Spring
                // Security barrar
                SecurityContextHolder.clearContext();
            }
        }

        filterChain.doFilter(request, response);
    }
}