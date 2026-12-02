package com.yomira.capitulo;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.micrometer.observation.autoconfigure.ObservationProperties.Http;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;

import com.yomira.identidade.DadosCadastroUsuario;
import com.yomira.identidade.DadosLoginUsuario;
import com.yomira.identidade.DadosUsuarioResposta;
import com.yomira.identidade.PapelUsuario;
import com.yomira.identidade.UsuarioServico;

import org.springframework.test.web.servlet.MockMvc;

import com.yomira.catalogo.DadoObraResposta;
import com.yomira.catalogo.DadosCadastroObra;
import com.yomira.catalogo.ObraServico;
import com.yomira.catalogo.StatusObra;
import com.yomira.catalogo.TipoObra;

import org.springframework.transaction.annotation.Transactional;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class CapituloControllerTests {

        String postTesteObras = "/api/v1/capitulos/obras/";
        String postTesteCapitulos = "/api/v1/capitulos/";

        @Autowired
        private MockMvc mockMvc;

        @Autowired
        private ObraServico obraServico;

        @Autowired
        private CapituloServico capituloServico;

        @Autowired
        private UsuarioServico usuarioServico;

        private String gerarTokenComPapel(String email, PapelUsuario papel) {
                DadosUsuarioResposta criado = usuarioServico.cadastrar(
                                new DadosCadastroUsuario("Usuario Teste", email, "SenhaSegura123!"));
                if (papel != PapelUsuario.LEITOR) {
                        usuarioServico.alterarPapel(criado.id(), papel);
                }

                return usuarioServico.autenticar(new DadosLoginUsuario(email, "SenhaSegura123!")).accessToken();
        }

        private DadoObraResposta criarObraPadrao() {
                return obraServico.cadastrar(new DadosCadastroObra(
                                "Jujusto Kaisen",
                                "Maldições e Feiticeiros",
                                "Gege Akutami",
                                "Gege Akutami",
                                TipoObra.MANGA,
                                StatusObra.FINALIZADA));
        }

        @Test
        void deveBloquearVisitanteNaoAutenticadoAoTentarAcessarCapitulos() throws Exception {
                DadoObraResposta obra = criarObraPadrao();

                mockMvc.perform(get(postTesteObras + obra.id()))
                                .andExpect(status().isForbidden());
        }

        @Test
        void deveBloquearComumAoTentarPublivarCapitulo() throws Exception {
                String tokenLeitor = gerarTokenComPapel("leitor.cap1@yomira.com", PapelUsuario.LEITOR);
                DadoObraResposta obra = criarObraPadrao();

                String jsonCapitulo = """
                                {
                                    "numero": 1
                                    "titulo": "Ryomen Sukuna"
                                }
                                """;

                mockMvc.perform(post(postTesteObras + obra.id())
                                .header("Authorization", "Bearer " + tokenLeitor)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(jsonCapitulo))
                                .andExpect(status().isForbidden());
        }

        @Test
        void devePermitirUploaderCadastrarCapitulosEEnviarPaginasValidandoMagicBytes() throws Exception {
                String tokenUploader = gerarTokenComPapel("uploader.teste.cap@yomira.com", PapelUsuario.UPLOADER);
                DadoObraResposta obra = criarObraPadrao();
                String jsonCapitulo = """
                                {
                                    "numero":"1",
                                    "titulo": "Ryomen Sukuna"
                                }
                                """;
                mockMvc.perform(post(postTesteObras + obra.id())
                                .header("Authorization", "Bearer " + tokenUploader)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(jsonCapitulo))
                                .andExpect(status().isCreated())
                                .andExpect(header().string("Location", containsString(postTesteCapitulos)))
                                .andExpect(jsonPath("$.numero").value(1))
                                .andExpect(jsonPath("$.titulo").value("Ryomen Sukuna"));
                // cadastrar capítulo extra via serviço para testar upload de páginas
                DadosCapituloResposta capExtra = capituloServico.cadastrar(
                                obra.id(),
                                new DadosCadastroCapitulo(new java.math.BigDecimal("1.5"), "Capitulo Extra"));
                byte[] bytesPngValido = new byte[] {
                                (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D
                };

                MockMultipartFile pagina1 = new MockMultipartFile("arquivos", "01.png", MediaType.IMAGE_PNG_VALUE,
                                bytesPngValido);

                MockMultipartFile pagina2 = new MockMultipartFile("arquivos", "02.png", MediaType.IMAGE_PNG_VALUE,
                                bytesPngValido);

                mockMvc.perform(multipart(HttpMethod.PUT, postTesteCapitulos + capExtra.id() + "/paginas")
                                .file(pagina1)
                                .file(pagina2)
                                .header("Authorization", "Bearer " + tokenUploader))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.paginas.length()").value(2))
                                .andExpect(jsonPath("$.paginas[0].ordem").value(1))
                                .andExpect(jsonPath("$.paginas[1].ordem").value(2));

                // Tentar enviar página maliciosa (script disfarçado de PNG) -> 422

                DadosCapituloResposta capMalicioso = capituloServico.cadastrar(obra.id(), new DadosCadastroCapitulo(
                                new java.math.BigDecimal(3.0), "Capitulo Malicioso"));

                MockMultipartFile paginaMaliciosa = new MockMultipartFile("arquivos", "hack.png",
                                MediaType.IMAGE_PNG_VALUE, "nao-eh-image".getBytes());

                mockMvc.perform(multipart(HttpMethod.PUT, postTesteCapitulos + capMalicioso.id() + "/paginas")
                                .file(paginaMaliciosa)
                                .header("Authorization", "Bearer " + tokenUploader))
                                .andExpect(status().isUnprocessableEntity());
        }

        @Test
        void devePermitirQueLeitorAutenticadoListeCapitulosEmOrdemNumerocaELeiaCapitulo() throws Exception {
                String tokenLeitor2 = gerarTokenComPapel("leitor.teste.cap2@yomira.com", PapelUsuario.LEITOR);
                DadoObraResposta obra = criarObraPadrao();

                // Cadastrar fora de ordem: 2, 1 e 1.5

                capituloServico.cadastrar(obra.id(), new DadosCadastroCapitulo(new java.math.BigDecimal("2"), "Cap 2"));

                DadosCapituloResposta cap1 = capituloServico.cadastrar(
                                obra.id(),
                                new DadosCadastroCapitulo(new java.math.BigDecimal("1"), "Cap 1"));

                capituloServico.cadastrar(obra.id(),
                                new DadosCadastroCapitulo(new java.math.BigDecimal("1.5"), "Extra 1.5"));

                // Deve lista ordenado numericamente 1 -> 1.5 -> 2

                mockMvc.perform(get(postTesteObras + obra.id())
                                .header("Authorization", "Bearer " + tokenLeitor2))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$[0].numero").value(1.0))
                                .andExpect(jsonPath("$[1].numero").value(1.5))
                                .andExpect(jsonPath("$[2].numero").value(2.0))
                                .andExpect(jsonPath("$[2].numero").value(2));

                // deve conseguir abrir um capitulo especifico pélo ID

                mockMvc.perform(get(postTesteCapitulos + cap1.id())
                                .header("Authorization", "Bearer " + tokenLeitor2))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.titulo").value("Cap 1"));
        }

        @Test
        void deveRestringirSubstituicaoDePaginasAModeracaoExigindoMotivoDeModeradorERegistrandoAuditoria()
                        throws Exception {
                String tokenUploader = gerarTokenComPapel("uploader.mod.pag@yomira.com", PapelUsuario.UPLOADER);
                String tokenModerador = gerarTokenComPapel("moderador.mod.pag@yomira.com", PapelUsuario.MODERADOR);
                String tokenAdmin = gerarTokenComPapel("admin.mod.pag@yomira.com", PapelUsuario.ADMINISTRADOR);

                DadoObraResposta obra = criarObraPadrao();
                DadosCapituloResposta capitulo = capituloServico.cadastrar(
                                obra.id(),
                                new DadosCadastroCapitulo(new java.math.BigDecimal("10"), "Cap Revisao"));

                byte[] bytesPngValido = new byte[] {
                                (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D
                };
                MockMultipartFile pagInicial1 = new MockMultipartFile("arquivos", "01.png", MediaType.IMAGE_PNG_VALUE,
                                bytesPngValido);
                MockMultipartFile pagInicial2 = new MockMultipartFile("arquivos", "02.png", MediaType.IMAGE_PNG_VALUE,
                                bytesPngValido);

                mockMvc.perform(multipart(HttpMethod.PUT, postTesteCapitulos + capitulo.id() + "/paginas")
                                .file(pagInicial1)
                                .file(pagInicial2)
                                .header("Authorization", "Bearer " + tokenUploader))
                                .andExpect(status().isOk());

                MockMultipartFile novaPagIndividual = new MockMultipartFile("arquivo", "01-corrigida.png",
                                MediaType.IMAGE_PNG_VALUE, bytesPngValido);

                // Ato 1: UPLOADER é bloqueado (403) na rota de substituição da Moderação
                mockMvc.perform(multipart(HttpMethod.PATCH, postTesteCapitulos + capitulo.id() + "/paginas/1")
                                .file(novaPagIndividual)
                                .param("motivo", "Tentativa indevida")
                                .header("Authorization", "Bearer " + tokenUploader))
                                .andExpect(status().isForbidden());

                // Ato 2: MODERADOR sem motivo é barrado (422)
                mockMvc.perform(multipart(HttpMethod.PATCH, postTesteCapitulos + capitulo.id() + "/paginas/1")
                                .file(novaPagIndividual)
                                .header("Authorization", "Bearer " + tokenModerador))
                                .andExpect(status().isUnprocessableEntity());

                // Ato 3: MODERADOR com motivo substitui página individual (200)
                mockMvc.perform(multipart(HttpMethod.PATCH, postTesteCapitulos + capitulo.id() + "/paginas/1")
                                .file(novaPagIndividual)
                                .param("motivo", "Balao com erro de traducao na pag 1")
                                .header("Authorization", "Bearer " + tokenModerador))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.paginas.length()").value(2));

                // Ato 4: ADMINISTRADOR substitui lote completo sem precisar de motivo (200)
                MockMultipartFile loteAdmin = new MockMultipartFile("arquivos", "unica.png", MediaType.IMAGE_PNG_VALUE,
                                bytesPngValido);
                mockMvc.perform(multipart(HttpMethod.PUT, postTesteCapitulos + capitulo.id() + "/paginas/moderacao")
                                .file(loteAdmin)
                                .header("Authorization", "Bearer " + tokenAdmin))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.paginas.length()").value(1));

                // Verifica se os 2 registros ficaram gravados na trilha forense de auditoria
                mockMvc.perform(get("/api/v1/administracao/auditoria")
                                .header("Authorization", "Bearer " + tokenAdmin))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.content[0].acao").value("SUBSTITUICAO_PAGINAS_CAPITULO"))
                                .andExpect(jsonPath("$.content[1].acao").value("SUBSTITUICAO_PAGINAS_CAPITULO"));
        }

}
