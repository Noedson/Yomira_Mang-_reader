package com.yomira.notificacoes;

import java.util.List;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

interface NotificacoesRepositorio extends JpaRepository<Notificacoes, UUID> {

    List<Notificacoes> findByUsuarioIdOrderByCriadoEmDesc(UUID usuarioId);

    List<Notificacoes> findByUsuarioIdAndLidaFalseOrderByCriadoEmDesc(UUID usuarioId);

    long countByUsuarioIdAndLidaFalse(UUID usuarioId);

}
