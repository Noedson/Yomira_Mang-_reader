package com.yomira.identidade;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class UsuarioControllerTests {
        @Autowired
        private MockMvc mockMvc;

        @Autowired
        private TokenJwtServico tokenJwtServico;

        @Autowired
        private UsuarioRepositorio usuarioRepositorio;

        @Test
        void deveRetornar201CreatedQuandoCadastroForValido() throws Exception {
                String jsonValido = """
                                {
                                "nomeExibicao":"Noedson",
                                "email":"noedson.http@yomira.com",
                                "senha":"SenhaSegura123!"
                                }
                                """;
                mockMvc.perform(post("/api/v1/identidade/usuario")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(jsonValido))
                                .andExpect(status().isCreated())
                                .andExpect(header().string("Location", containsString("/api/v1/identidade/usuario/")))
                                .andExpect(jsonPath("$.id").isNotEmpty())
                                .andExpect(jsonPath("$.nomeExibicao").value("Noedson"))
                                .andExpect(jsonPath("$.email").value("noedson.http@yomira.com"))
                                .andExpect(jsonPath("$.papel").value("LEITOR"))
                                .andExpect(jsonPath("$.senha").doesNotExist())
                                .andExpect(jsonPath("$.senhaHash").doesNotExist());
        }

        @Test
        void deveRetornar400ProblemDetailQuandoDadosForemInvalidos() throws Exception {
                String jsonInvalido = """
                                {
                                        "nomeExibicao": "A",
                                        "email": "email-invalido",
                                        "senha": "123"
                                }
                                """;

                mockMvc.perform(post("/api/v1/identidade/usuario")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(jsonInvalido))
                                .andExpect(status().isBadRequest())
                                .andExpect(jsonPath("$.title").value("Dados de entrada inválidos"))
                                .andExpect(jsonPath("$.status").value(400))
                                .andExpect(jsonPath("$.campos.nomeExibicao").exists())
                                .andExpect(jsonPath("$.campos.email").exists())
                                .andExpect(jsonPath("$.campos.senha").exists());

        }

        @Test
        void deveRetornar422ProblemDetailQuandoEmailJaEstiverCadastrado() throws Exception {
                String json = """
                                {
                                        "nomeExibicao": "Leitor",
                                        "email": "duplicado@yomira.com",
                                        "senha": "SenhaSegura123!"
                                }
                                """;

                /* Primeiro Cadastro -> 201 */

                mockMvc.perform(post("/api/v1/identidade/usuario")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(json))
                                .andExpect(status().isCreated());

                /* Segundo deve dar 422 */

                mockMvc.perform(post("/api/v1/identidade/usuario")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(json))
                                .andExpect(status().isUnprocessableEntity())
                                .andExpect(jsonPath("$.status").value(422))
                                .andExpect(jsonPath("$.title").value("Isso que tentou fazer é Proibido"));
        }

        @Test
        void deveRetornar200ETokenJwtQuandoLoginForValido() throws Exception {
                String jsonCadastrado = """
                                {
                                        "nomeExibicao": "Noedson",
                                        "email": "login.sucesso@yomira.com",
                                        "senha": "SenhaSegura123!"
                                }
                                """;
                mockMvc.perform(post("/api/v1/identidade/usuario")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(jsonCadastrado))
                                .andExpect(status().isCreated());

                String jsonLogin = """
                                {
                                        "email": "LOGIN.SUCESSO@YOMIRA.COM",
                                        "senha": "SenhaSegura123!"
                                }
                                """;
                mockMvc.perform(post("/api/v1/identidade/usuario/login")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(jsonLogin))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                                .andExpect(jsonPath("$.expiresIn").value(1800))
                                .andExpect(jsonPath("$.usuario.email").value("login.sucesso@yomira.com"))
                                .andExpect(jsonPath("$.usuario.papel").value("LEITOR"));
        }

        @Test
        void deveRetornar401ProblemDetailCredenciaisInvalidas() throws Exception {
                String jsonLoginInexistente = """
                                {
                                        "email":"fantasma@yomira.com",
                                        "senha":"SenhaQualquer123!"
                                }
                                """;
                mockMvc.perform(post("/api/v1/identidade/usuario/login")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(jsonLoginInexistente))
                                .andExpect(status().isUnauthorized())
                                .andExpect(jsonPath("$.status").value(401))
                                .andExpect(jsonPath("$.title").value("Falha de Autenticação"))
                                .andExpect(jsonPath("$.detail").value("Credenciais Invalidas"));
        }

        @Test
        void deveRetornar200EDadoDoPerfilQuandoTokenJwtForValido() throws Exception {
                Usuario usuario = usuarioRepositorio.save(new Usuario(
                                "Noedson Logado",
                                "logado@yomira.com",
                                "$2a$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW",
                                PapelUsuario.LEITOR));

                String token = tokenJwtServico.gerarToken(usuario);

                mockMvc.perform(get("/api/v1/identidade/usuario/meuPerfil")
                                .header("Authorization", "Bearer " + token))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.id").value(usuario.getId().toString()))
                                .andExpect(jsonPath("$.nomeExibicao").value("Noedson Logado"))
                                .andExpect(jsonPath("$.email").value("logado@yomira.com"))
                                .andExpect(jsonPath("$.papel").value("LEITOR"));
        }

}
