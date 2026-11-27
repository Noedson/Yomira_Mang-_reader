package com.yomira.biblioteca;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.yomira.catalogo.DadoObraResposta;
import com.yomira.catalogo.DadosCadastroObra;
import com.yomira.catalogo.ObraServico;
import com.yomira.catalogo.StatusObra;
import com.yomira.catalogo.TipoObra;
import com.yomira.identidade.DadosCadastroUsuario;
import com.yomira.identidade.DadosLoginUsuario;
import com.yomira.identidade.UsuarioServico;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class BibliotecaControllerTests {

    private static final String ROTA_BIBLIOTECA = "/api/v1/bibliotecas";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UsuarioServico usuarioServico;

    @Autowired
    private ObraServico obraServico;

    private String cadastrarELogarLeitor(String nome, String email) {
        usuarioServico.cadastrar(new DadosCadastroUsuario(nome, email, "SenhaSegura123!"));
        return usuarioServico.autenticar(new DadosLoginUsuario(email, "SenhaSegura123!")).accessToken();
    }

    private DadoObraResposta criarObra(String titulo) {
        return obraServico.cadastrar(new DadosCadastroObra(
                titulo,
                "Sinopse de " + titulo,
                "Autor",
                "Artista",
                TipoObra.MANGA,
                StatusObra.EM_LANCAMENTO));
    }

    @Test
    void deveAdicionarAtualizarFiltrarERemoverObraDaBibliotecaDoLeitor() throws Exception {
        String token = cadastrarELogarLeitor("Noedson", "estante@yomira.com");
        DadoObraResposta obra1 = criarObra("Frieren");
        DadoObraResposta obra2 = criarObra("Dandadan");

        // 1. Adiciona Frieren como PLANEJO_LER (favorito = false)
        String jsonPlanejoLer = """
                {
                    "status": "PLANEJO_LER",
                    "favorito": false
                }
                """;

        mockMvc.perform(put(ROTA_BIBLIOTECA + "/obras/" + obra1.id())
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(jsonPlanejoLer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PLANEJO_LER"))
                .andExpect(jsonPath("$.favorito").value(false));

        // 2. Atualiza Frieren para LENDO e favorito = true (Upsert no mesmo item!)
        String jsonLendoFavorito = """
                {
                    "status": "LENDO",
                    "favorito": true
                }
                """;

        mockMvc.perform(put(ROTA_BIBLIOTECA + "/obras/" + obra1.id())
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(jsonLendoFavorito))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("LENDO"))
                .andExpect(jsonPath("$.favorito").value(true));

        // 3. Adiciona Dandadan como CONCLUIDO (favorito = false)
        String jsonConcluido = """
                {
                    "status": "CONCLUIDO",
                    "favorito": false
                }
                """;

        mockMvc.perform(put(ROTA_BIBLIOTECA + "/obras/" + obra2.id())
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(jsonConcluido))
                .andExpect(status().isOk());

        // 4. Filtra apenas favoritos -> só deve retornar Frieren (1 item)
        mockMvc.perform(get(ROTA_BIBLIOTECA)
                .header("Authorization", "Bearer " + token)
                .param("apenasFavorito", "true"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].obraId").value(obra1.id().toString()));

        // 5. Remove Dandadan da biblioteca -> 204 No Content
        mockMvc.perform(delete(ROTA_BIBLIOTECA + "/obras/" + obra2.id())
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isNoContent());

        // 6. Lista biblioteca inteira -> só sobrou 1 item
        mockMvc.perform(get(ROTA_BIBLIOTECA)
                .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
    }
}