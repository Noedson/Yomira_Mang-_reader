package com.yomira.biblioteca;

import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.yomira.identidade.Usuario;

import jakarta.validation.Valid;

import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;

import java.util.List;
import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

@RestController
@RequestMapping("/api/v1/bibliotecas")
public class BibliotecaController {

    private final ItemBibliotecaRepositorio itemBibliotecaRepositorio;
    private final BibliotecaServico bibliotecaServico;

    public BibliotecaController(BibliotecaServico bibliotecaServico,
            ItemBibliotecaRepositorio itemBibliotecaRepositorio) {
        this.bibliotecaServico = bibliotecaServico;
        this.itemBibliotecaRepositorio = itemBibliotecaRepositorio;
    }

    @PutMapping("/obras/{obraId}")
    public ResponseEntity<DadosItemBibliotecaResposta> salverOuAtualizar(
            @AuthenticationPrincipal Usuario usuarioLogado,
            @PathVariable UUID obraId,
            @Valid @RequestBody DadosAtualizacaoBiblioteca dados) {
        return ResponseEntity.ok(bibliotecaServico.salvarOuAtualizar(usuarioLogado.getId(), obraId, dados));
    }

    @GetMapping
    public ResponseEntity<List<DadosItemBibliotecaResposta>> listaMinhaBiblioteca(
            @AuthenticationPrincipal Usuario usuarioLogado,
            @RequestParam(required = false) StatusBiblioteca status,
            @RequestParam(required = false) Boolean apenasFavorito) {
        return ResponseEntity
                .ok(bibliotecaServico.listarMinhaBiblioteca(usuarioLogado.getId(), status, apenasFavorito));
    }

    @DeleteMapping("/obras/{obraId}")
    public ResponseEntity<Void> removerDaBiblioteca(
            @AuthenticationPrincipal Usuario usuarioLogado,
            @PathVariable UUID obraId) {
        bibliotecaServico.removerDaBiblioteca(usuarioLogado.getId(), obraId);
        return ResponseEntity.noContent().build();
    }

}
