package com.yomira.notificacoes;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.yomira.identidade.Usuario;

@RestController
@RequestMapping("/api/v1/notificacoes")
public class NotificacoeController {

    private final NotificacoesServico notificacoesServico;

    public NotificacoeController(NotificacoesServico notificacoesServico) {
        this.notificacoesServico = notificacoesServico;
    }

    @GetMapping
    public ResponseEntity<List<DadosNotificacaoResposta>> listarMinhasNotificacoes(
            @AuthenticationPrincipal Usuario usuarioLogado,
            @RequestParam(required = false) Boolean apenasNaoLidas) {
        return ResponseEntity.ok(
                notificacoesServico.listarMinhasNotificacoes(usuarioLogado.getId(),
                        apenasNaoLidas));
    }

    @GetMapping("/nao-lidas/contagem")
    public ResponseEntity<Map<String, Long>> contarNaoLidas(
            @AuthenticationPrincipal Usuario usuarioLogado) {
        long total = notificacoesServico.contarNaoLidas(usuarioLogado.getId());
        return ResponseEntity.ok(Map.of("naoLidas", total));
    }

    @PatchMapping("/{id}/lida")
    public ResponseEntity<DadosNotificacaoResposta> marcarComoLida(
            @AuthenticationPrincipal Usuario usuarioLogado,
            @PathVariable UUID id) {
        return ResponseEntity.ok(notificacoesServico.marcarComoLida(usuarioLogado.getId(), id));
    }

    @PatchMapping("/ler-todas")
    public ResponseEntity<Void> marcarComoLidas(
            @AuthenticationPrincipal Usuario usuarioLogado) {
        notificacoesServico.marcarTodasComoLida(usuarioLogado.getId());
        return ResponseEntity.noContent().build();
    }

}
