package com.yomira.comentarios;

import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Repositorio package - private para a entidade {@link Comentario}
 * ComentarioRepositorio
 */
interface ComentarioRepositorio extends JpaRepository<Comentario, UUID> {

    /**
     * Listagem publica para leitores: retorna apenas cometário ativos (deletado =
     * false)
     */

    Page<Comentario> findByObraIdAndDeletadoFalseOrderByCriadoEmDesc(UUID obraId, Pageable paginacao);

    /**
     * Listagem de auditoria para Moderadores/Administradores: inclui comentário com
     * deletado=true)
     * 
     *
     */

    Page<Comentario> findByObraIdOrderByCriadoEmDesc(UUID obraId, Pageable paginacao);
}