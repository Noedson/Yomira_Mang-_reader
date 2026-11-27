package com.yomira.identidade;

import java.time.Instant;
import java.util.UUID;

public record DadosUsuarioAdminResposta(
        UUID id,
        String nomeExibicao,
        String email,
        PapelUsuario papel,
        boolean ativo,
        boolean apoiadorAtivo,
        Instant apoiadorAte,
        Instant criadoEm) {

    public static DadosUsuarioAdminResposta resposta(Usuario usuario) {
        return new DadosUsuarioAdminResposta(usuario.getId(),
                usuario.getNomeExibicao(),
                usuario.getEmail(),
                usuario.getPapel(),
                usuario.isAtivo(),
                usuario.isApoiadorAte(),
                usuario.getApoiadorAte(),
                usuario.getCriadoEm());

    }

}
