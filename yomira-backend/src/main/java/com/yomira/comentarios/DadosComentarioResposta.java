package com.yomira.comentarios;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record DadosComentarioResposta(
        UUID id,
        UUID usuarioId,
        UUID obraId,
        String texto,
        Integer nota,
        boolean editado,
        boolean deletado,
        List<DadosHistoricoResposta> historicoEdicoes,
        Instant criadoEm,
        Instant atualizadoEm) {
    /**
     * Resposta para leitores comuns: oculto o historico interno de edições
     * anteriores
     */

    public static DadosComentarioResposta respostaPublica(
            Comentario comentario) {
        return new DadosComentarioResposta(
                comentario.getId(),
                comentario.getUsuarioId(),
                comentario.getObraId(),
                comentario.getTexto(),
                comentario.getNota(),
                comentario.isEditado(),
                comentario.isDeletado(),
                List.of(),
                comentario.getCriadoEm(),
                comentario.getAtualizadoEm());
    }

    /**
     * Resposta completa de auditoria para Moderadores e Administradores:
     * inclui o historico completo de texto/notas anteriores e status deletado
     */
    public static DadosComentarioResposta respostaAuditoriaModeracao(
            Comentario comentario) {
        List<DadosHistoricoResposta> historico = comentario.getHistoricoEdicoes()
                .stream()
                .map(DadosHistoricoResposta::resposta)
                .toList();
        return new DadosComentarioResposta(
                comentario.getId(),
                comentario.getUsuarioId(),
                comentario.getObraId(),
                comentario.getTexto(),
                comentario.getNota(),
                comentario.isEditado(),
                comentario.isDeletado(),
                historico,
                comentario.getCriadoEm(),
                comentario.getAtualizadoEm());
    }

}
