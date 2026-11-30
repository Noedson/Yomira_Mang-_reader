package com.yomira.biblioteca;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

interface ItemBibliotecaRepositorio extends JpaRepository<ItemBiblioteca, UUID> {
    Optional<ItemBiblioteca> findByUsuarioIdAndObraId(UUID usuarioId, UUID obraId);

    List<ItemBiblioteca> findByUsuarioIdOrderByAtualizadoEmDesc(UUID usuarioId);

    List<ItemBiblioteca> findByUsuarioIdAndStatusOrderByAtualizadoEmDesc(UUID usuarioId, StatusBiblioteca status);

    List<ItemBiblioteca> findByUsuarioIdAndFavoritoTrueOrderByAtualizadoEmDesc(UUID usuarioId);

    List<ItemBiblioteca> findByObraIdAndStatusNot(UUID obraId, StatusBiblioteca statusIgnorado);

    List<ItemBiblioteca> findByUsuarioIdAndStatusAndFavoritoTrueOrderByAtualizadoEmDesc(
            UUID usuarioId,
            StatusBiblioteca status);

}
