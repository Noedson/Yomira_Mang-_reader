package com.yomira.leitura;

import java.util.List;
import java.util.UUID;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.yomira.identidade.Usuario;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/leitura/progresso")
public class LeituraController {

    private final LeituraServico leituraServico;

    public LeituraController(LeituraServico leituraServico) {
        this.leituraServico = leituraServico;
    }

    @PutMapping
    public ResponseEntity<DadosProgressoResposta> registrarProgresso(
            @AuthenticationPrincipal Usuario usuarioLogado,
            @Valid @RequestBody DadosRegistroProgresso dados) {
        DadosProgressoResposta resposta = leituraServico.registrarProgresso(usuarioLogado.getId(), dados);
        return ResponseEntity.ok(resposta);
    }

    @GetMapping("/historico")
    public ResponseEntity<List<DadosProgressoResposta>> listarMeuHistorico(
            @AuthenticationPrincipal Usuario usuarioLogado) {
        return ResponseEntity.ok(leituraServico.listarMeuHistorico(usuarioLogado.getId()));
    }

    @GetMapping("/obras/{obraId}")
    public ResponseEntity<DadosProgressoResposta> buscarMeuProgressoNaObra(
            @AuthenticationPrincipal Usuario usuarioLogado,
            @PathVariable UUID obraId) {
        return ResponseEntity.ok(leituraServico.buscarMeuProgressoNaObra(usuarioLogado.getId(), obraId));
    }
}