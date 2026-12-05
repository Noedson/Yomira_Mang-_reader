package com.yomira.notificacoes;

import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.util.UUID;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.yomira.biblioteca.BibliotecaServico;
import com.yomira.biblioteca.DadosAtualizacaoBiblioteca;
import com.yomira.biblioteca.StatusBiblioteca;
import com.yomira.capitulo.CapituloServico;
import com.yomira.capitulo.DadosCadastroCapitulo;
import com.yomira.catalogo.DadoObraResposta;
import com.yomira.catalogo.DadosCadastroObra;
import com.yomira.catalogo.ObraServico;
import com.yomira.catalogo.StatusObra;
import com.yomira.catalogo.TipoObra;
import com.yomira.compartilhado.tratamentoDeExcecao.RegraDeNegocioExcecao;
import com.yomira.identidade.DadosCadastroUsuario;
import com.yomira.identidade.DadosLoginUsuario;
import com.yomira.identidade.DadosUsuarioResposta;
import com.yomira.identidade.PapelUsuario;
import com.yomira.identidade.UsuarioServico;
import com.yomira.capitulo.DadosCapituloResposta;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import org.springframework.http.MediaType;
import com.yomira.identidade.PapelUsuario;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class NotificacoesControllerTests {

        private static final String ROTA_NOTIFICACOES = "/api/v1/notificacoes";

        @Autowired
        private MockMvc mockMvc;

        @Autowired
        private UsuarioServico usuarioServico;

        @Autowired
        private ObraServico obraServico;

        @Autowired
        private BibliotecaServico bibliotecaServico;

        @Autowired
        private CapituloServico capituloServico;

        @Autowired
        private NotificacoesRepositorio notificacoesRepositorio;

        private record UsuarioAutenticado(UUID id, String token) {
        }

        private UsuarioAutenticado cadastrarELogar(String nome, String email) {
                DadosUsuarioResposta usuario = usuarioServico.cadastrar(
                                new DadosCadastroUsuario(nome, email, "SenhaSegura123!"));
                String token = usuarioServico.autenticar(
                                new DadosLoginUsuario(email, "SenhaSegura123!")).accessToken();
                return new UsuarioAutenticado(usuario.id(), token);
        }

        private DadoObraResposta criarObraComCapa(String titulo) {
                DadoObraResposta obra = obraServico.cadastrar(new DadosCadastroObra(
                                titulo,
                                "Sinopse de " + titulo,
                                "Chugong",
                                "DUBU",
                                TipoObra.MANHWA,
                                StatusObra.FINALIZADA));

                byte[] pngValido = new byte[] {
                                (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
                                0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52
                };
                MockMultipartFile capa = new MockMultipartFile("arquivo", "capa.png", "image/png", pngValido);
                return obraServico.atualizarCapa(obra.id(), capa);
        }

        @Test
        void deveNotificarApenasSeguidoresAtivosEnriquecerComCapaEBloquearIdor() throws Exception {
                // 1. Visitante sem token é barrado (Deny-by-Default)
                mockMvc.perform(get(ROTA_NOTIFICACOES))
                                .andExpect(status().isForbidden());

                // 2. Cenário: seguidor ativo vs leitor que abandonou vs invasor externo
                UsuarioAutenticado seguidor = cadastrarELogar("Seguidor", "seguidor@yomira.com");
                UsuarioAutenticado abandonou = cadastrarELogar("Abandonou", "abandonou@yomira.com");
                UsuarioAutenticado invasor = cadastrarELogar("Invasor", "invasor@yomira.com");

                DadoObraResposta obra = criarObraComCapa("Solo Leveling");

                bibliotecaServico.salvarOuAtualizar(
                                seguidor.id(), obra.id(), new DadosAtualizacaoBiblioteca(StatusBiblioteca.LENDO, true));
                bibliotecaServico.salvarOuAtualizar(
                                abandonou.id(), obra.id(),
                                new DadosAtualizacaoBiblioteca(StatusBiblioteca.ABANDONADO, false));

                // 3. Publica capítulos 10.00 e 10.50 -> dispara notificações automaticamente!
                // capituloServico.cadastrar(obra.id(),
                // new DadosCadastroCapitulo(new BigDecimal("10.00"), "A Masmorra Dupla"));
                // capituloServico.cadastrar(obra.id(), new DadosCadastroCapitulo(new
                // BigDecimal("10.50"), null));

                DadosCapituloResposta cap10 = capituloServico.cadastrar(
                                obra.id(), new DadosCadastroCapitulo(new BigDecimal("10.00"), "A Masmorra Dupla"));
                DadosCapituloResposta cap10Meio = capituloServico.cadastrar(
                                obra.id(), new DadosCadastroCapitulo(new BigDecimal("10.50"), null));

                byte[] pngValido = new byte[] {
                                (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
                                0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52
                };
                MockMultipartFile pagina = new MockMultipartFile("arquivos", "01.png", "image/png", pngValido);

                // Publica as páginas -> AGORA dispara as notificações para os seguidores!
                capituloServico.enviarPaginas(cap10.id(), List.of(pagina));
                capituloServico.enviarPaginas(cap10Meio.id(), List.of(pagina));

                // 4. Quem abandonou NÃO recebe notificações
                mockMvc.perform(get(ROTA_NOTIFICACOES + "/nao-lidas/contagem")
                                .header("Authorization", "Bearer " + abandonou.token()))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.naoLidas").value(0));

                // 5. Seguidor ativo tem 2 não lidas enriquecidas com título, slug e capa da
                // obra
                mockMvc.perform(get(ROTA_NOTIFICACOES + "/nao-lidas/contagem")
                                .header("Authorization", "Bearer " + seguidor.token()))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.naoLidas").value(2));

                mockMvc.perform(get(ROTA_NOTIFICACOES)
                                .header("Authorization", "Bearer " + seguidor.token()))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.length()").value(2))
                                .andExpect(jsonPath("$[0].tituloObra").value("Solo Leveling"))
                                .andExpect(jsonPath("$[0].slugObra").value("solo-leveling"))
                                .andExpect(jsonPath("$[0].urlCapa", containsString("/yomira-capas/")))
                                .andExpect(jsonPath("$[1].mensagem",
                                                containsString("[Solo Leveling] Novo capítulo 10 disponível")));

                // 6. Blindagem Anti-IDOR: invasor tenta marcar a notificação do seguidor como
                // lida -> 404!
                UUID notificacaoDoSeguidorId = notificacoesRepositorio
                                .findByUsuarioIdOrderByCriadoEmDesc(seguidor.id())
                                .getFirst()
                                .getId();

                mockMvc.perform(patch(ROTA_NOTIFICACOES + "/" + notificacaoDoSeguidorId + "/lida")
                                .header("Authorization", "Bearer " + invasor.token()))
                                .andExpect(status().isNotFound());

                // 7. Seguidor marca 1 como lida -> sobra 1 não lida no filtro
                mockMvc.perform(patch(ROTA_NOTIFICACOES + "/" + notificacaoDoSeguidorId + "/lida")
                                .header("Authorization", "Bearer " + seguidor.token()))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.lida").value(true));

                mockMvc.perform(get(ROTA_NOTIFICACOES)
                                .header("Authorization", "Bearer " + seguidor.token())
                                .param("apenasNaoLidas", "true"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.length()").value(1));

                // 8. Seguidor marca todas como lidas -> 204 No Content e contagem zera
                mockMvc.perform(patch(ROTA_NOTIFICACOES + "/ler-todas")
                                .header("Authorization", "Bearer " + seguidor.token()))
                                .andExpect(status().isNoContent());

                mockMvc.perform(get(ROTA_NOTIFICACOES + "/nao-lidas/contagem")
                                .header("Authorization", "Bearer " + seguidor.token()))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.naoLidas").value(0));
        }

        @Test
        void deveSuprimirNotificacoesIndividuaisEConsolidarNotificacaoEmLote() throws Exception {
                UsuarioAutenticado seguidor = cadastrarELogar("Seguidor Lote", "seguidor.lote@yomira.com");
                UsuarioAutenticado uploader = cadastrarELogar("Uploader Lote", "uploader.lote@yomira.com");
                usuarioServico.alterarPapel(uploader.id(), PapelUsuario.UPLOADER);
                String tokenUploader = usuarioServico.autenticar(
                                new DadosLoginUsuario("uploader.lote@yomira.com", "SenhaSegura123!")).accessToken();

                DadoObraResposta obra = criarObraComCapa("Omniscient Reader");
                bibliotecaServico.salvarOuAtualizar(
                                seguidor.id(), obra.id(),
                                new DadosAtualizacaoBiblioteca(StatusBiblioteca.LENDO, false));

                DadosCapituloResposta cap1Rascunho = capituloServico.cadastrar(
                                obra.id(), new DadosCadastroCapitulo(new BigDecimal("1"), null));
                // Retomada idempotente: capítulo 1 está sem páginas -> reaproveita o mesmo ID!
                DadosCapituloResposta cap1 = capituloServico.cadastrar(
                                obra.id(), new DadosCadastroCapitulo(new BigDecimal("1"), "Início"));
                assertEquals(cap1Rascunho.id(), cap1.id());
                assertEquals("Início", cap1.titulo());

                DadosCapituloResposta cap2 = capituloServico.cadastrar(
                                obra.id(), new DadosCadastroCapitulo(new BigDecimal("2"), "Protagonista"));

                byte[] pngValido = new byte[] {
                                (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
                                0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52
                };
                MockMultipartFile pag1 = new MockMultipartFile("arquivos", "01.png", "image/png", pngValido);
                MockMultipartFile pag2 = new MockMultipartFile("arquivos", "01.png", "image/png", pngValido);

                // 1. Envia páginas com notificar=false -> persiste as páginas E gera 0
                // notificações
                DadosCapituloResposta cap1Publicado = capituloServico.enviarPaginas(cap1.id(), List.of(pag1), false);
                DadosCapituloResposta cap2Publicado = capituloServico.enviarPaginas(cap2.id(), List.of(pag2), false);
                assertEquals(1, cap1Publicado.paginas().size());
                assertEquals(1, cap2Publicado.paginas().size());

                // Trava Anti-Nuke: agora que cap1 já possui páginas, recadastrar deve ser
                // bloqueado!
                assertThrows(RegraDeNegocioExcecao.class, () -> capituloServico.cadastrar(
                                obra.id(), new DadosCadastroCapitulo(new BigDecimal("1"), "Tentativa Duplicada")));

                mockMvc.perform(get("/api/v1/capitulos/" + cap1.id())
                                .header("Authorization", "Bearer " + seguidor.token()))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.paginas.length()").value(1));

                String payloadLote = """
                                {
                                    "quantidade": 2,
                                    "numeroInicial": 1,
                                    "numeroFinal": 2
                                }
                                """;

                // 2. LEITOR comum é barrado com 403
                mockMvc.perform(post("/api/v1/capitulos/obras/" + obra.id() + "/notificar-lotes")
                                .header("Authorization", "Bearer " + seguidor.token())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payloadLote))
                                .andExpect(status().isForbidden());

                // 3. UPLOADER dispara a notificação consolidada -> 204 e 1 única notificação
                mockMvc.perform(post("/api/v1/capitulos/obras/" + obra.id() + "/notificar-lotes")
                                .header("Authorization", "Bearer " + tokenUploader)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(payloadLote))
                                .andExpect(status().isNoContent());

                mockMvc.perform(get(ROTA_NOTIFICACOES)
                                .header("Authorization", "Bearer " + seguidor.token()))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.length()").value(1))
                                .andExpect(jsonPath("$[0].mensagem", containsString("Cap. 1 ao 2")));
        }

}