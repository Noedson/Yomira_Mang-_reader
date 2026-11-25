package com.yomira.catalogo;

import java.net.URI;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/catalogo/obras")
public class ObraController {

    private final ObraServico obraServico;

    public ObraController(ObraServico obraServico) {
        this.obraServico = obraServico;
    }

    @PostMapping
    public ResponseEntity<DadoObraResposta> cadastrar(@Valid @RequestBody DadosCadastroObra dados) {
        DadoObraResposta resposta = obraServico.cadastrar(dados);

        URI uri = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{slug}")
                .buildAndExpand(resposta.slug())
                .toUri();
        return ResponseEntity.created(uri).body(resposta);

    }

    @PutMapping("/{id}")
    public ResponseEntity<DadoObraResposta> atualizar(@PathVariable UUID id,
            @Valid @RequestBody DadosCadastroObra dados) {
        DadoObraResposta resposta = obraServico.atualizarMetadados(id, dados);
        return ResponseEntity.ok(resposta);
    }

    @GetMapping
    public ResponseEntity<Page<DadoObraResposta>> listar(
            @RequestParam(required = false) String titulo,
            @PageableDefault(size = 12, sort = "titulo") Pageable paginacao) {
        Page<DadoObraResposta> pagina = obraServico.listar(titulo, paginacao);
        return ResponseEntity.ok(pagina);
    }

    @GetMapping("/{slug}")
    public ResponseEntity<DadoObraResposta> buscarPorSlug(
            @PathVariable String slug) {
        DadoObraResposta resposta = obraServico.buscarPorSlug(slug);
        return ResponseEntity.ok(resposta);
    }

}
