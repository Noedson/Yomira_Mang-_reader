package com.yomira.identidade;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import com.auth0.jwt.exceptions.JWTVerificationException;

@SpringBootTest
@Transactional
class TokenServicoTests {

    @Autowired
    private TokenJwtServico tokenJwtServico;

    @Autowired
    private UsuarioRepositorio usuarioRepositorio;

    @Test
    void deveGerarTokenValidoEExtrairIdDoUsuario() {
        Usuario usuario = usuarioRepositorio.save(
                new Usuario(
                        "Noedson",
                        "noedson.jwt@yomira.com",
                        "$2a$12$hashSimuladoDeTeste12345678901234567890123456",
                        PapelUsuario.LEITOR));

        String token = tokenJwtServico.gerarToken(usuario);
        assertNotNull(token);

        UUID idExtraido = tokenJwtServico.validarTokenEExtraiUsuario(token);
        assertEquals(usuario.getId(), idExtraido);
    }

    @Test
    void deveRejeitarTokenAdulteradoOuInvalido() {
        Usuario usuario = usuarioRepositorio.save(new Usuario(
                "Noedson",
                "noedson.hacker@yomira.com",
                "$2a$12$hashSimuladoDeTeste12345678901234567890123456",
                PapelUsuario.LEITOR));

        String tokenOriginal = tokenJwtServico.gerarToken(usuario);
        String tokenAdulterado = tokenOriginal + "adulterado";

        assertThrows(JWTVerificationException.class, () -> {
            tokenJwtServico.validarTokenEExtraiUsuario(tokenAdulterado);
        });
    }

    @Test
    void deveRecusarSegredoComMenosDe32Caracteres() {
        assertThrows(IllegalArgumentException.class, () -> {
            new TokenJwtServico("segredo-curto-demais", 1800);
        });
    }

}
