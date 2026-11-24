package com.yomira.identidade;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@Transactional

class UsuarioRepositorioTests {

    @Autowired
    private UsuarioRepositorio usuarioRepositorio;

    @Test
    void deveSalvarUsuarioPrencherAuditoriaBuscarBuscarPorEmailIgnorandoMaiuscula() {
        Usuario novoUsuario = new Usuario(
                "Noedson",
                "noedson@gmail.com",
                "$argon2id$v=19$m=65536,t=3,p=1$hash_simulado",
                PapelUsuario.LEITOR

        );

        Usuario usuarioSalvo = usuarioRepositorio.saveAndFlush(novoUsuario);

        // validação dos campos herdados

        assertNotNull(usuarioSalvo.getId());
        assertNotNull(usuarioSalvo.getCriadoEm());
        assertNotNull(usuarioSalvo.getAtualizadoEm());
        assertTrue(usuarioSalvo.isAtivo());

        // validação da busca parametrizada ignorando maiuscula e minuscula

        Optional<Usuario> encontrado = usuarioRepositorio.findByEmailIgnoreCase("NOEDSON@GMAIL.COM");
        assertTrue(encontrado.isPresent());
        assertEquals("Noedson", encontrado.get().getNomeExibicao());
        assertTrue(usuarioRepositorio.existsByEmailIgnoreCase("NOEDSON@GMAIL.COM"));

    }

    @Test
    void deveRejeitarEmailDuplicadoNoBancoDeDados() {
        Usuario primeiro = new Usuario(
                "Leitor Um",
                "duplicado@yomira.com",
                "$argon2id$hash1",
                PapelUsuario.LEITOR);

        usuarioRepositorio.saveAndFlush(primeiro);

        Usuario segundo = new Usuario(
                "Leitor Dois",
                "duplicado@yomira.com",
                "$argon2id$hash2",
                PapelUsuario.LEITOR);

        // Garante que a constraint uk_usuarios_email do PostgreSQL bloqueia a duplicata

        assertThrows(DataIntegrityViolationException.class, () -> {
            usuarioRepositorio.saveAndFlush(segundo);
        });
    }

}
