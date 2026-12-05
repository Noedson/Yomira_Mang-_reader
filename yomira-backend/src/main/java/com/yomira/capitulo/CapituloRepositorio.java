package com.yomira.capitulo;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Repositório dos Capitulos package-private para a entidade {@link Capitulo}
 * CapituloRepositorio
 */

interface CapituloRepositorio extends JpaRepository<Capitulo, UUID> {
    boolean existsByObraIdAndNumero(UUID obraId, BigDecimal numero);

    Optional<Capitulo> findByObraIdAndNumero(UUID obraId, BigDecimal numero);

    List<Capitulo> findByObraIdOrderByNumeroAsc(UUID obraId);
}
