package com.yomira.leitura;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ProgressoLeituroRepositorio extends JpaRepository<ProgressoLeitura, UUID> {
    Optional<ProgressoLeitura> findByUsuarioIdAndObraId(UUID usuarioId, UUID obraId);

    List<ProgressoLeitura> findByUsuarioIdOrderByAtualizadoEmDesc(UUID usuarioId);
}
