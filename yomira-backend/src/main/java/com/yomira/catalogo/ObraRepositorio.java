package com.yomira.catalogo;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Page;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * Repositório de persistencia para a entidade {@link Obra}
 * <p>
 * Visibilidade package-private apenas classes do módulo
 * {@code com.yomira.catalogo}
 * podemo acessar a tabela de obras diretamente
 * <p>
 * Catalogo
 */

interface ObraRepositorio extends JpaRepository<Obra, UUID> {

    boolean existsBySlugIgnoreCase(String slug);

    boolean existsByIdAndAtivaTrue(UUID id);

    Optional<Obra> findByTituloIgnoreCase(String titulo);

    Page<Obra> findByTituloContainingIgnoreCase(String titulo, Pageable pageable);

    Page<Obra> findByTituloContainingIgnoreCaseAndGenerosSlugIgnoreCase(String titulo, String generoSlug,
            Pageable pageable);

    Optional<Obra> findBySlugIgnoreCase(String slug);

    Page<Obra> findByGenerosSlugIgnoreCase(String generoSlug, Pageable pageable);

    Page<Obra> findByAtivaTrue(Pageable pageable);

    Page<Obra> findByAtivaTrueAndTituloContainingIgnoreCase(String titulo, Pageable pageable);

    Page<Obra> findByAtivaTrueAndGenerosSlugIgnoreCase(String generoSlug, Pageable pageable);

    Page<Obra> findByAtivaTrueAndTituloContainingIgnoreCaseAndGenerosSlugIgnoreCase(String titulo, String generoSlug,
            Pageable pageable);

}
