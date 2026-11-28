package com.yomira.comentarios;

import com.yomira.catalogo.DadoObraResposta;
import com.yomira.catalogo.DadosCadastroObra;
import com.yomira.catalogo.ObraServico;
import com.yomira.catalogo.StatusObra;
import com.yomira.catalogo.TipoObra;
import com.yomira.identidade.DadosCadastroUsuario;
import com.yomira.identidade.DadosLoginUsuario;
import com.yomira.identidade.PapelUsuario;
import com.yomira.identidade.UsuarioServico;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class ComentarioControllerTests {

        private static final String ROTA_COMENTARIOS = "/api/v1/comentarios";

        @Autowired
        private MockMvc mockMvc;

        @Autowired
        private UsuarioServico usuarioServico;

        @Autowired
        private ObraServico obraServico;

        @Autowired
        private ComentarioServico comentarioServico;

        private String cadastrarELogarLeitor(String nome, String email) {
                usuarioServico.cadastrar(new DadosCadastroUsuario(nome, email, "SenhaSegura123!"));
                return usuarioServico.autenticar(new DadosLoginUsuario(email, "SenhaSegura123!")).accessToken();
        }

        private DadoObraResposta criarObraPadrao() {
                return obraServico.cadastrar(new DadosCadastroObra(
                                "Chainsaw Man",
                                "A história de Denji e Pochita.",
                                "Tatsuki Fujimoto",
                                "Tatsuki Fujimoto",
                                TipoObra.MANGA,
                                StatusObra.EM_LANCAMENTO));
        }

        @Test
        void deveSanitizarXssPermitirEdicaoParcialGuardarHistoricoEProtegerComSoftDeleteEModeracao() throws Exception {
                String tokenAutor = cadastrarELogarLeitor("Autor Comentario", "autor.comentario@yomira.com");
                String tokenInvasor = cadastrarELogarLeitor("Leitor Invasor", "invasor.comentario@yomira.com");
                DadoObraResposta obra = criarObraPadrao();

                // 1. Autor publica comentário com tentativa de Stored XSS e figurinha
                // (:pochita-feliz:) + nota 4
                String jsonPublicacao = """
                                {
                                    "texto": "Muito bom! <script>alert('xss')</script> :pochita-feliz:",
                                    "nota": 4
                                }
                                """;

                mockMvc.perform(post(ROTA_COMENTARIOS + "/obras/" + obra.id())
                                .header("Authorization", "Bearer " + tokenAutor)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(jsonPublicacao))
                                .andExpect(status().isCreated())
                                .andExpect(jsonPath("$.texto", containsString("&lt;script&gt;")))
                                .andExpect(jsonPath("$.texto", containsString(":pochita-feliz:")))
                                .andExpect(jsonPath("$.nota").value(4))
                                .andExpect(jsonPath("$.editado").value(false));

                UUID comentarioId = comentarioServico
                                .listarPorObra(obra.id(), PapelUsuario.LEITOR, PageRequest.of(0, 10))
                                .getContent().get(0).id();

                // 2. Edição Parcial 1: Autor edita SOMENTE a nota (para 5), sem enviar o texto
                String jsonEdicaoSomenteNota = """
                                {
                                    "nota": 5
                                }
                                """;

                mockMvc.perform(put(ROTA_COMENTARIOS + "/" + comentarioId)
                                .header("Authorization", "Bearer " + tokenAutor)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(jsonEdicaoSomenteNota))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.nota").value(5))
                                .andExpect(jsonPath("$.texto", containsString(":pochita-feliz:")))
                                .andExpect(jsonPath("$.editado").value(true));

                // 3. Edição Parcial 2: Autor edita SOMENTE o texto, mantendo a nota 5
                String jsonEdicaoSomenteTexto = """
                                {
                                    "texto": "Obra prima absoluta!"
                                }
                                """;

                mockMvc.perform(put(ROTA_COMENTARIOS + "/" + comentarioId)
                                .header("Authorization", "Bearer " + tokenAutor)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(jsonEdicaoSomenteTexto))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.texto").value("Obra prima absoluta!"))
                                .andExpect(jsonPath("$.nota").value(5))
                                .andExpect(jsonPath("$.editado").value(true));

                // 4. Segurança Anti-IDOR: Invasor tenta editar e deletar o comentário do Autor
                // -> 404
                mockMvc.perform(put(ROTA_COMENTARIOS + "/" + comentarioId)
                                .header("Authorization", "Bearer " + tokenInvasor)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(jsonEdicaoSomenteTexto))
                                .andExpect(status().isNotFound());

                mockMvc.perform(delete(ROTA_COMENTARIOS + "/" + comentarioId)
                                .header("Authorization", "Bearer " + tokenInvasor))
                                .andExpect(status().isNotFound());

                // 5. Autor deleta o próprio comentário (Soft Delete) -> 204 No Content
                mockMvc.perform(delete(ROTA_COMENTARIOS + "/" + comentarioId)
                                .header("Authorization", "Bearer " + tokenAutor))
                                .andExpect(status().isNoContent());

                // 6. Para um LEITOR comum navegando na obra, o comentário deletado não aparece
                // mais (0 itens)
                mockMvc.perform(get(ROTA_COMENTARIOS + "/obras/" + obra.id())
                                .header("Authorization", "Bearer " + tokenInvasor))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.content.length()").value(0));

                // 7. Para um MODERADOR navegando na obra com sua autoridade, o comentário
                // aparece com tag deletado=true e com as 2 edições no histórico!
                Page<DadosComentarioResposta> visaoModerador = comentarioServico.listarPorObra(
                                obra.id(), PapelUsuario.MODERADOR, PageRequest.of(0, 10));

                assertEquals(1, visaoModerador.getTotalElements());
                DadosComentarioResposta comentarioAuditado = visaoModerador.getContent().get(0);
                assertTrue(comentarioAuditado.deletado());
                assertEquals(2, comentarioAuditado.historicoEdicoes().size());
                assertEquals(4, comentarioAuditado.historicoEdicoes().get(0).notaAnterior());
                assertEquals(5, comentarioAuditado.historicoEdicoes().get(1).notaAnterior());
        }
}