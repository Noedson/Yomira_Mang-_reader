package com.yomira.leitura;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.yomira.capitulo.CapituloServico;
import com.yomira.capitulo.DadosCadastroCapitulo;
import com.yomira.capitulo.DadosCapituloResposta;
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
class LeituraControllerTests {

    private static final String senha = "SenhaSegura123!";

    private static final String ROTA_PROGRESSO = "/api/v1/leitura/progresso";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UsuarioServico usuarioServico;

    @Autowired
    private ObraServico obraServico;

    @Autowired
    private CapituloServico capituloServico;

    private String cadastrartELogarLeitor(String nome, String email, String senha) {
        usuarioServico.cadastrar(new DadosCadastroUsuario(nome, email, senha));
        return usuarioServico.autenticar(new DadosLoginUsuario(email, senha)).accessToken();
    }

    private String cadastrartELogarLeitorComSenha(String nome, String email) {
        usuarioServico.cadastrar(new DadosCadastroUsuario(nome, email, senha));
        return usuarioServico.autenticar(new DadosLoginUsuario(email, senha)).accessToken();
    }

    private DadosCapituloResposta criarObraECapituloComDuasPaginas() {
        DadoObraResposta obra = obraServico.cadastrar(new DadosCadastroObra(
                "Chainsaw Man",
                "Caçadores de demônios",
                "Tatsuki Fujimoto",
                "Tatsuki Fujimoto",
                TipoObra.MANGA,
                StatusObra.EM_LANCAMENTO));

        DadosCapituloResposta capitulo = capituloServico.cadastrar(
                obra.id(),
                new DadosCadastroCapitulo(
                        new BigDecimal("1"),
                        "Cão e Motoserra"));
        byte[] bytesPngValido = new byte[] {
                (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D
        };

        MockMultipartFile p1 = new MockMultipartFile("arquivo", "1.png", MediaType.IMAGE_PNG_VALUE, bytesPngValido);
        MockMultipartFile p2 = new MockMultipartFile("arquivo", "2.png", MediaType.IMAGE_PNG_VALUE, bytesPngValido);

        return capituloServico.enviarPaginas(capitulo.id(), List.of(p1, p2));
    }

    @Test
    void deveRegistrarAtualizarProgressoEMarcarConcluidoNaUltimaPagina() throws Exception {
        String tokenLeitor = cadastrartELogarLeitor("Noedson Leitor", "leitor@yomira.com", senha);
        DadosCapituloResposta capitulo = criarObraECapituloComDuasPaginas();

        // 1. Leitor abre a pagina 1 de 2 -> concluido dever ser false

        String jsonPagina1 = """
                {
                    "capituloId": "%s",
                    "paginaAtual": 1
                }
                """.formatted(capitulo.id());

        mockMvc.perform(put(ROTA_PROGRESSO)
                .header("Authorization", "Bearer " + tokenLeitor)
                .contentType(MediaType.APPLICATION_JSON)
                .content(jsonPagina1))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.obraId").value(capitulo.obraId().toString()))
                .andExpect(jsonPath("$.capituloId").value(capitulo.id().toString()))
                .andExpect(jsonPath("$.paginaAtual").value(1))
                .andExpect(jsonPath("$.concluido").value(false));

        // 2. Leitor avança para a página 2 de 2 (última) -> concluido vira true (Upsert
        // no mesmo registro)

        String jsonPagina2 = """
                {
                    "capituloId": "%s",
                    "paginaAtual": 2
                }
                """.formatted(capitulo.id());

        mockMvc.perform(put(ROTA_PROGRESSO)
                .header("Authorization", "Bearer " + tokenLeitor)
                .contentType(MediaType.APPLICATION_JSON)
                .content(jsonPagina2))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.paginaAtual").value(2))
                .andExpect(jsonPath("$.concluido").value(true));

        // 3. Consulta o histórico -> deve ter apenas 1 registro (não duplicou!)
        mockMvc.perform(get(ROTA_PROGRESSO + "/historico")
                .header("Authorization", "Bearer " + tokenLeitor))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].paginaAtual").value(2))
                .andExpect(jsonPath("$[0].concluido").value(true));
    }

    @Test
    void deveRejeitarPaginanaMaiorQueTotalDoCapituloEIsolarProgressoEntreUsuariosContrIdor() throws Exception {
        String tokenLeitor1 = cadastrartELogarLeitorComSenha("Leitor Um", "um@yomira.com");
        String tokenLeitor2 = cadastrartELogarLeitorComSenha("Leitor Dois", "dois@yomira.com");
        DadosCapituloResposta capitulo = criarObraECapituloComDuasPaginas();

        // 1. Tenta registrar pagina 99 e um capitulo com duas paginas -> 422
        String jsonPaginaInvalida = """
                {
                    "capituloId": "%s",
                    "paginaAtual": 99
                }
                """.formatted(capitulo.id());

        mockMvc.perform(put(ROTA_PROGRESSO)
                .header("Authorization", "Bearer " + tokenLeitor1)
                .contentType(MediaType.APPLICATION_JSON)
                .content(jsonPaginaInvalida))
                .andExpect(status().isUnprocessableEntity());
        // 2. Leitor 1 registra página 1 valida

        String jsonValido = """
                {
                    "capituloId": "%s",
                    "paginaAtual": 1
                }
                """.formatted(capitulo.id());
        // 3. Anti-IDOR: Leitor 2 consulta seu próprio histórico e progresso na obra ->
        // não vê dados do Leitor 1
        mockMvc.perform(put(ROTA_PROGRESSO)
                .header("Authorization", "Bearer " + tokenLeitor1)
                .contentType(MediaType.APPLICATION_JSON)
                .content(jsonValido))
                .andExpect(status().isOk());

        mockMvc.perform(get(ROTA_PROGRESSO + "/historico")
                .header("Authorization", "Bearer " + tokenLeitor2))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        mockMvc.perform(get(ROTA_PROGRESSO + "/obras/" + capitulo.obraId())
                .header("Authorization", "Bearer " + tokenLeitor2))
                .andExpect(status().isNotFound());

    }
}
