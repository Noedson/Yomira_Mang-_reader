package com.yomira.catalogo;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

interface GeneroRepositorio extends JpaRepository<Genero, UUID> {

    Optional<Genero> findBySlugIgnoreCase(String slug);

    boolean existsBySlugIgnoreCase(String slug);

    List<Genero> findAllByOrderByNomeAsc();

}
