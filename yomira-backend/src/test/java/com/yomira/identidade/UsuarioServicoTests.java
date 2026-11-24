package com.yomira.identidade;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

import com.yomira.compartilhado.tratamentoDeExcecao.RegraDeNegocioExcecao;

@SpringBootTest
@Transactional
/**
 * Teste do
 * UsuarioServicoTests
 */
class UsuarioServicoTests {
    @Autowired
    private UsuarioRepositorio usuarioRepositorio;

    @Autowired
    private UsuarioServico usuarioServico;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Test
    void deveCadastrarUsuarioNormalizadoPapelLeitorESenhaComHashBCRypt() {
        DadosCadastroUsuario dados = new DadosCadastroUsuario(
                " Noedson ",
                "NOEDSON.NOVO@Yomira.com",
                "SenhaForte123!");

        DadosUsuarioResposta resposta = usuarioServico.cadastrar(dados);

        // 1. validação do DTO de resposta

        assertNotNull(resposta.id());
        assertEquals("Noedson", resposta.nomeExibicao());
        assertEquals(PapelUsuario.LEITOR, resposta.papel());
        assertNotNull(resposta.criadoEm());

        // 2. Valida no baco se a senha sofreio hashing com custo 12

        Usuario usuarioBanco = usuarioRepositorio.findById(resposta.id()).orElseThrow();

        assertNotEquals("SenhaForte123!", usuarioBanco.getSenhaHash());
        assertTrue(usuarioBanco.getSenhaHash().startsWith("$2a$12$"));
        assertTrue(passwordEncoder.matches("SenhaForte123!", usuarioBanco.getSenhaHash()));

    }

    @Test
    void deveLancarRegraDeNegocioExcecaoQuandoEmailExistir() {
        DadosCadastroUsuario primeiro = new DadosCadastroUsuario(
                "Leitor Um",
                "existe@yomira.com",
                "SenhaForte123!");

        usuarioServico.cadastrar(primeiro);

        DadosCadastroUsuario segundo = new DadosCadastroUsuario(
                "Leitor 2",
                "EXISTE@YOMIRA.COM",
                "SenhaForte123!");

        assertThrows(RegraDeNegocioExcecao.class, () -> {

            usuarioServico.cadastrar(segundo);

        }

        );

    }

    @Test
    void naoDeveExporSenhaEmTextoPuroNoToStringDoDto() {
        DadosCadastroUsuario dados = new DadosCadastroUsuario(
                "Noedson",
                "noedson@yomira.com",
                "MinhaSenhaÉFodaPraCaralho!");

        String log = dados.toString();

        assertFalse(log.contains("MinhaSenhaÉFodaPraCaralho!"));
        assertTrue(log.contains("[PROTEGIDO]"));
    }
}
