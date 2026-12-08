package com.yomira.identidade;

import java.time.Instant;
import java.util.UUID;

/**
 * DTO de saída com os dados públicos/seguro do usuario
 * DadosUsuarioResposta
 */

public record DadosUsuarioResposta(
        UUID id,
        String nomeExibicao,
        String email,
        PapelUsuario papel,
        boolean ativo,
        Instant apoiadorAte,
        Instant criadoEm) {
    /**
     * métodos fabrica para converter a entidade Usuario em um DTO seguro de
     * resposta
     */

    public static DadosUsuarioResposta resposta(Usuario usuario) {
        return new DadosUsuarioResposta(
                usuario.getId(),
                usuario.getNomeExibicao(),
                usuario.getEmail(),
                usuario.getPapel(),
                usuario.isAtivo(),
                usuario.getApoiadorAte(),
                usuario.getCriadoEm());
    }
}
