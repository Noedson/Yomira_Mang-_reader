package com.yomira.administracao;

import java.io.IOException;
import java.net.Authenticator;
import java.nio.charset.StandardCharsets;

import org.springframework.boot.actuate.endpoint.SecurityContext;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import com.yomira.identidade.PapelUsuario;
import com.yomira.identidade.Usuario;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

public class FiltroModoPlataforma extends OncePerRequestFilter {

    private final AdministracaoServico administracaoServico;

    public FiltroModoPlataforma(AdministracaoServico administracaoServico) {
        this.administracaoServico = administracaoServico;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain

    ) throws ServletException, IOException {

        String caminho = request.getRequestURI();

        // rotas vitais sempre abertas para evitar DeadLock Operacional(Admin precisa
        // conseguir logar)

        if ("/actuator/health".equals(caminho)
                || ("POST".equalsIgnoreCase(request.getMethod()))
                        && "/api/v1/identidade/usuario/login".equals(caminho)) {

            filterChain.doFilter(request, response);
            return;

        }

        ModoOperacaoPlataforma motoAtual = administracaoServico.obterModoAtual();

        if (motoAtual == ModoOperacaoPlataforma.LIVRE) {
            filterChain.doFilter(request, response);
            return;
        }

        Usuario usuarioLogado = extrairUsuarioAutenticado();

        if (possuiAcessoNoModo(usuarioLogado, motoAtual)) {
            filterChain.doFilter(request, response);
            return;
        }

        escreverBloqueioModoPlataforma(response, motoAtual);

    }

    private Usuario extrairUsuarioAutenticado() {

        Authentication auteticacao = SecurityContextHolder.getContext().getAuthentication();

        if (auteticacao != null && auteticacao.getPrincipal() instanceof Usuario usuario) {
            return usuario;
        }
        return null;

    }

    private boolean possuiAcessoNoModo(Usuario usuario, ModoOperacaoPlataforma modo) {
        if (usuario == null) {
            return false;
        }

        PapelUsuario papel = usuario.getPapel();

        return switch (modo) {
            case LIVRE -> true;
            case RESTRITO -> usuario.isApoiadorAte()
                    || papel == PapelUsuario.UPLOADER
                    || papel == PapelUsuario.MODERADOR
                    || papel == PapelUsuario.ADMINISTRADOR;
            case SUPER_RESTRITO -> papel == PapelUsuario.UPLOADER
                    || papel == PapelUsuario.MODERADOR
                    || papel == PapelUsuario.ADMINISTRADOR;
            case HIPER_RESTRITO -> papel == PapelUsuario.MODERADOR
                    || papel == PapelUsuario.ADMINISTRADOR;
        };
    }

    private void escreverBloqueioModoPlataforma(HttpServletResponse response, ModoOperacaoPlataforma modo)
            throws IOException {
        response.setStatus(HttpStatus.FORBIDDEN.value());
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.setContentType("application/problem+json");
        String json = """
                {
                    "title": "Plataforma em modo restrito",
                    "status": 403,
                    "detail": O acesso atual à plataforma está limitado pelo modo %s."
                }
                """.formatted(modo.name());

        response.getWriter().write(json);

    }

}
