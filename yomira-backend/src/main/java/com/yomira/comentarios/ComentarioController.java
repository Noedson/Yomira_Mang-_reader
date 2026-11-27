package com.yomira.comentarios;

import java.net.URI;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import com.yomira.identidade.Usuario;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/comentarios")
public class ComentarioController {

    private final ComentarioServico comentarioServico;

    public ComentarioController(ComentarioServico comentarioServico) {
        this.comentarioServico = comentarioServico;
    }

    @PostMapping("/obras/{obraId}")
    public ResponseEntity<DadosComentarioResposta> publicar(
            @AuthenticationPrincipal Usuario usuarioLogado,
            @PathVariable UUID obraId,
            @Valid @RequestBody DadosCadastroComentario dados) {
        DadosComentarioResposta resposta = comentarioServico.publicar(
                usuarioLogado.getId(),
                obraId,
                dados);

        URI uri = ServletUriComponentsBuilder.fromCurrentContextPath()
                .path("/api/v1/comentarios/{id}")
                .buildAndExpand(resposta.id())
                .toUri();

        return ResponseEntity.created(uri).body(resposta);
    }

    @PutMapping("/{comentarioId}")
    public ResponseEntity<DadosComentarioResposta> editar(
            @AuthenticationPrincipal Usuario usurioLogado,
            @PathVariable UUID comentarioId,
            @Valid @RequestBody DadosCadastroComentario dados) {
        DadosComentarioResposta resposta = comentarioServico.editar(usurioLogado.getId(),
                comentarioId, dados);
        return ResponseEntity.ok(resposta);
    }

    @DeleteMapping("/{comentarioId}")
    public ResponseEntity<Void> deletar(
            @AuthenticationPrincipal Usuario usuarioLogado,
            @PathVariable UUID comentarioId) {
        comentarioServico.deletar(usuarioLogado.getId(), usuarioLogado.getPapel(), comentarioId);

        return ResponseEntity.noContent().build();
    }

    @GetMapping("/obras/{obraId}")
    public ResponseEntity<Page<DadosComentarioResposta>> listaComentario(
            @AuthenticationPrincipal Usuario usuarioLogado,
            @PathVariable UUID obraId,
            @PageableDefault(size = 20) Pageable paginacao) {
        return ResponseEntity.ok(
                comentarioServico.listarPorObra(obraId, usuarioLogado.getPapel(), paginacao));
    }
}
