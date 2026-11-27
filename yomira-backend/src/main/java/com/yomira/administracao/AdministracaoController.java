package com.yomira.administracao;

import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.yomira.identidade.DadosUsuarioAdminResposta;
import com.yomira.identidade.Usuario;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/v1/administracao")
public class AdministracaoController {

    private final AdministracaoServico administracaoServico;

    public AdministracaoController(AdministracaoServico administracaoServico) {
        this.administracaoServico = administracaoServico;
    }

    @GetMapping("/modo-plataforma")
    public ResponseEntity<DadosConfiguracaoPlataformaResposta> obterConfiguracaoPlataforma() {
        return ResponseEntity.ok(administracaoServico.obterConfiguracaoPlataforma());
    }

    @PutMapping("/modo-plataforma")
    public ResponseEntity<DadosConfiguracaoPlataformaResposta> alterarModoPlataforma(
            @AuthenticationPrincipal Usuario adminLogado,
            @Valid @RequestBody DadosModoAlteracaoPlataforma dados) {
        return ResponseEntity.ok(administracaoServico.alterarModoPlataforma(adminLogado, dados));
    }

    @GetMapping("/usuarios")
    public ResponseEntity<Page<DadosUsuarioAdminResposta>> listarUsuarios(Pageable paginacao) {
        return ResponseEntity.ok(administracaoServico.listarUsuarios(paginacao));
    }

    @PatchMapping("/usuarios/{id}/suspender")
    public ResponseEntity<DadosUsuarioAdminResposta> suspenderUsuario(
            @AuthenticationPrincipal Usuario responsavel,
            @PathVariable UUID id,
            @Valid @RequestBody(required = false) DadosSuspensaoUsuario dados) {
        return ResponseEntity.ok(administracaoServico.suspenderUsuario(responsavel, id, dados));
    }

    @PatchMapping("/usuarios/{id}/reativar")
    public ResponseEntity<DadosUsuarioAdminResposta> reativarUsuario(
            @AuthenticationPrincipal Usuario responsavel,
            @PathVariable UUID id,
            @Valid @RequestBody(required = false) DadosSuspensaoUsuario dados) {
        return ResponseEntity.ok(administracaoServico.reativarUsuario(responsavel, id, dados));
    }

    @PatchMapping("/usuarios/{id}/papel")
    public ResponseEntity<DadosUsuarioAdminResposta> alterarPapelUsuario(
            @AuthenticationPrincipal Usuario adminLogado,
            @PathVariable UUID id,
            @Valid @RequestBody DadosAlteracaoPapel dados) {
        return ResponseEntity.ok(administracaoServico.alterarPapelUsuario(adminLogado, id, dados));
    }

    @PatchMapping("/usuarios/{id}/apoio")
    public ResponseEntity<DadosUsuarioAdminResposta> definirApoioUsuario(
            @AuthenticationPrincipal Usuario adminLogado,
            @PathVariable UUID id,
            @RequestBody DadosConcessaoApoio dados) {
        return ResponseEntity.ok(administracaoServico.definirApoioUsuario(adminLogado, id, dados));
    }

    @GetMapping("/auditoria")
    public ResponseEntity<Page<DadosLogAuditoriaResposta>> listarAuditoria(Pageable paginacao) {
        return ResponseEntity.ok(administracaoServico.listarAuditoria(paginacao));
    }

}