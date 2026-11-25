package com.yomira.identidade;

import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import jakarta.validation.Valid;

import java.net.URI;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.GetMapping;

@RestController
@RequestMapping("/api/v1/identidade/usuario")
public class UsuarioController {
    private final UsuarioServico usuarioServico;

    public UsuarioController(UsuarioServico usuarioServico) {
        this.usuarioServico = usuarioServico;
    }

    @PostMapping
    public ResponseEntity<DadosUsuarioResposta> cadastrar(@Valid @RequestBody DadosCadastroUsuario dados) {
        DadosUsuarioResposta reposta = usuarioServico.cadastrar(dados);
        URI uri = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(reposta.id())
                .toUri();
        return ResponseEntity.created(uri).body(reposta);
    }

    @PostMapping("/login")
    public ResponseEntity<DadosTokenResposta> login(@Valid @RequestBody DadosLoginUsuario dados) {
        DadosTokenResposta resposta = usuarioServico.autenticar(dados);
        return ResponseEntity.ok(resposta);
    }

    @GetMapping("/meuPerfil")
    public ResponseEntity<DadosUsuarioResposta> meuPerfil(@AuthenticationPrincipal Usuario usuarioLogado) {
        return ResponseEntity.ok(DadosUsuarioResposta.resposta(usuarioLogado));
    }

}
