package com.yomira.capitulo;

import java.net.URI;
import java.util.List;
import java.util.UUID;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import com.yomira.identidade.PapelUsuario;
import com.yomira.identidade.Usuario;
import com.yomira.notificacoes.DadosNotificacaoLoteCapitulos;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/capitulos")
public class CapituloController {

    private final CapituloServico capituloServico;

    public CapituloController(CapituloServico capituloServico) {
        this.capituloServico = capituloServico;
    }

    @PostMapping("/obras/{obraId}")
    public ResponseEntity<DadosCapituloResposta> cadastrar(
            @PathVariable UUID obraId,
            @Valid @RequestBody DadosCadastroCapitulo dados) {

        DadosCapituloResposta resposta = capituloServico.cadastrar(obraId, dados);

        URI uri = ServletUriComponentsBuilder.fromCurrentContextPath()
                .path("/api/v1/capitulos/{id}")
                .buildAndExpand(resposta.id())
                .toUri();

        return ResponseEntity.created(uri).body(resposta);

    }

    @PutMapping(value = "/{capituloId}/paginas", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<DadosCapituloResposta> enviarPaginas(
            @PathVariable UUID capituloId,
            @RequestParam("arquivos") List<MultipartFile> arquivos,
            @RequestParam(value = "notificar", defaultValue = "true") boolean notificar) {
        DadosCapituloResposta resposta = capituloServico.enviarPaginas(capituloId, arquivos, notificar);
        return ResponseEntity.ok(resposta);
    }

    @PostMapping(value = "/{capituloId}/paginas/bloco", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<List<String>> enviarBlocoPaginas(
            @PathVariable UUID capituloId,
            @RequestParam("arquivos") List<MultipartFile> arquivos) {
        return ResponseEntity.ok(capituloServico.enviarBlocoPaginas(capituloId, arquivos));
    }

    @PutMapping("/{capituloId}/paginas/finalizar")
    public ResponseEntity<DadosCapituloResposta> finalizarPaginasEmBloco(
            @PathVariable UUID capituloId,
            @RequestBody List<String> urlsPaginas,
            @RequestParam(value = "notificar", defaultValue = "true") boolean notificar) {
        return ResponseEntity.ok(capituloServico.finalizarPaginasEmBloco(capituloId, urlsPaginas, notificar));
    }

    @GetMapping("/obras/{obraId}")
    public ResponseEntity<List<DadosCapituloResumoResposta>> listarPorObra(
            @AuthenticationPrincipal Usuario usuarioLogado,
            @PathVariable UUID obraId) {
        return ResponseEntity.ok(capituloServico.listarPorObra(obraId, podeVerDesativadas(usuarioLogado)));
    }

    @GetMapping("/{capituloId}")
    public ResponseEntity<DadosCapituloResposta> buscarPorId(
            @AuthenticationPrincipal Usuario usuarioLogado,
            @PathVariable UUID capituloId) {
        return ResponseEntity.ok(capituloServico.buscarPorId(capituloId, podeVerDesativadas(usuarioLogado)));
    }

    @PatchMapping(value = "/{capituloId}/paginas/{ordem}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<DadosCapituloResposta> substituirPaginaIndividual(
            @AuthenticationPrincipal Usuario usuarioLogado,
            @PathVariable UUID capituloId,
            @PathVariable int ordem,
            @RequestParam("arquivo") MultipartFile arquivo,
            @RequestParam(value = "motivo", required = false) String motivo) {
        DadosCapituloResposta resposta = capituloServico.substituirPaginaIndividualModeracao(usuarioLogado, capituloId,
                ordem, arquivo, motivo);
        return ResponseEntity.ok(resposta);

    }

    @PutMapping(value = "/{capituloId}/paginas/moderacao", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<DadosCapituloResposta> substituirTodasPaginasModeracao(
            @AuthenticationPrincipal Usuario usuarioLogado,
            @PathVariable UUID capituloId,
            @RequestParam("arquivos") List<MultipartFile> arquivos,
            @RequestParam(value = "motivo", required = false) String motivo) {
        DadosCapituloResposta resposta = capituloServico.substituirTodasPaginasModeracao(
                usuarioLogado,
                capituloId,
                arquivos,
                motivo);
        return ResponseEntity.ok(resposta);
    }

    @PostMapping("/obras/{obraId}/notificar-lotes")
    public ResponseEntity<Void> notificarLote(
            @PathVariable UUID obraId,
            @Valid @RequestBody DadosNotificacaoLoteCapitulos dados) {
        capituloServico.notificarLotePublicacao(obraId, dados);
        return ResponseEntity.noContent().build();
    }

    private boolean podeVerDesativadas(Usuario usuario) {
        return usuario != null
                && (usuario.getPapel() == PapelUsuario.MODERADOR || usuario.getPapel() == PapelUsuario.ADMINISTRADOR);
    }

    @DeleteMapping("/{capituloId}/paginas/{ordem}")
    public ResponseEntity<DadosCapituloResposta> removerPaginaIndividual(
            @AuthenticationPrincipal Usuario usuarioLogado,
            @PathVariable UUID capituloId,
            @PathVariable int ordem,
            @RequestParam(value = "motivo", required = false) String motivo) {
        DadosCapituloResposta resposta = capituloServico.removerPaginaModeracao(
                usuarioLogado, capituloId, ordem, motivo);
        return ResponseEntity.ok(resposta);
    }

    @DeleteMapping("/{capituloId}/paginas")
    public ResponseEntity<DadosCapituloResposta> removerMultiplasPaginas(
            @AuthenticationPrincipal Usuario usuarioLogado,
            @PathVariable UUID capituloId,
            @RequestParam("ordens") java.util.Set<Integer> ordens,
            @RequestParam(value = "motivo", required = false) String motivo) {
        DadosCapituloResposta resposta = capituloServico.removerPaginasModeracao(
                usuarioLogado, capituloId, ordens, motivo);
        return ResponseEntity.ok(resposta);
    }

    @PostMapping(value = "/{capituloId}/paginas", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<DadosCapituloResposta> adicionarPaginas(
            @AuthenticationPrincipal Usuario usuarioLogado,
            @PathVariable UUID capituloId,
            @RequestParam(value = "posicao", required = false) Integer posicao,
            @RequestParam("arquivos") List<MultipartFile> arquivos,
            @RequestParam(value = "motivo", required = false) String motivo) {
        DadosCapituloResposta resposta = capituloServico.adicionarPaginasModeracao(
                usuarioLogado, capituloId, posicao, arquivos, motivo);
        return ResponseEntity.ok(resposta);
    }

}
