package com.yomira.catalogo;

import java.net.URI;
import java.util.List;
import java.util.Set;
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

import io.micrometer.core.ipc.http.HttpSender.Response;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.multipart.MultipartFile;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;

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
            @RequestParam(required = false) String genero,
            @PageableDefault(size = 12, sort = "titulo") Pageable paginacao) {
        Page<DadoObraResposta> pagina = obraServico.listar(titulo, genero, paginacao);
        return ResponseEntity.ok(pagina);
    }

    @GetMapping("/{slug}")
    public ResponseEntity<DadoObraResposta> buscarPorSlug(
            @PathVariable String slug) {
        DadoObraResposta resposta = obraServico.buscarPorSlug(slug);
        return ResponseEntity.ok(resposta);
    }

    @GetMapping("/id/{id}")
    public ResponseEntity<DadoObraResposta> buscarPorId(
            @PathVariable UUID id) {
        return ResponseEntity.ok(obraServico.buscarPorId(id));
    }

    @PostMapping("/generos")
    public ResponseEntity<DadosGeneroResposta> cadastrarGenero(
            @Valid @RequestBody DadosCadastroGenero dados) {
        DadosGeneroResposta resposta = obraServico.cadastrarGenero(dados);
        URI uri = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{slug}")
                .buildAndExpand(resposta.slug())
                .toUri();
        return ResponseEntity.created(uri).body(resposta);
    }

    @GetMapping("/generos")
    public ResponseEntity<List<DadosGeneroResposta>> listarGeneros() {
        return ResponseEntity.ok(obraServico.listarGenero());
    }

    @PutMapping("/{id}/generos")
    public ResponseEntity<DadoObraResposta> definirGeneros(
            @PathVariable UUID id,
            @RequestBody @NotEmpty Set<UUID> generosId) {
        return ResponseEntity.ok(obraServico.definirGeneroDaObra(id, generosId));

    }

    @PatchMapping(value = "/{id}/capa", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<DadoObraResposta> atualizarCapa(
            @PathVariable UUID id,
            @RequestParam("arquivo") MultipartFile arquivo) {
        return ResponseEntity.ok(obraServico.atualizarCapa(id, arquivo));
    }

    @PutMapping(value = "/{id}/capa", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<DadoObraResposta> substituirCapaModeracao(
            @PathVariable UUID id,
            @RequestParam("arquivo") MultipartFile arquivo) {
        return ResponseEntity.ok(obraServico.substituirCapaModeracao(id, arquivo));
    }

}
