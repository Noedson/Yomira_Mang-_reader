package com.yomira.catalogo;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.springframework.mock.web.MockMultipartFile;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import org.springframework.http.HttpMethod;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class ObraControllerTests {

        @Autowired
        private MockMvc mockMvc;

        @Autowired
        private ObraServico obraServico;

        @Test
        @WithMockUser(roles = "UPLOADER")
        void devePermitirQueUploaderCadastreNovaObraEGereSlugSanitizado() throws Exception {
                String jsonNovaObra = """
                                {
                                    "titulo": "Solo Leveling: Arise! (2ª Temporada)",
                                    "sinopse": null,
                                    "autor": "Chugong",
                                    "artista": null,
                                    "tipo": "MANHWA",
                                    "status": "EM_LANCAMENTO"
                                }
                                """;

                mockMvc.perform(post("/api/v1/catalogo/obras")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(jsonNovaObra))
                                .andExpect(status().isCreated())
                                .andExpect(header().string("Location",
                                                containsString("/api/v1/catalogo/obras/solo-leveling-arise-2a-temporada")))
                                .andExpect(jsonPath("$.id").isNotEmpty())
                                .andExpect(jsonPath("$.titulo").value("Solo Leveling: Arise! (2ª Temporada)"))
                                .andExpect(jsonPath("$.slug").value("solo-leveling-arise-2a-temporada"))
                                .andExpect(jsonPath("$.tipo").value("MANHWA"))
                                .andExpect(jsonPath("$.status").value("EM_LANCAMENTO"));
        }

        @Test
        @WithMockUser(roles = "LEITOR")
        void deveBloquearCadastroDeObraPorLeitorComumCom403Forbidden() throws Exception {
                String jsonNovaObra = """
                                {
                                    "titulo": "Obra Não Autorizada",
                                    "tipo": "MANGA",
                                    "status": "EM_LANCAMENTO"
                                }
                                """;

                mockMvc.perform(post("/api/v1/catalogo/obras")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(jsonNovaObra))
                                .andExpect(status().isForbidden());
        }

        @Test
        @WithMockUser(roles = "UPLOADER")
        void deveBloquearEdicaoDeMetadadosPorUploaderRespeitandoSegregacaoDeFuncoes() throws Exception {
                DadoObraResposta obraCriada = obraServico.cadastrar(new DadosCadastroObra(
                                "One Piece",
                                null,
                                "Eiichiro Oda",
                                "Eiichiro Oda",
                                TipoObra.MANGA,
                                StatusObra.EM_LANCAMENTO));

                String jsonEdicao = """
                                {
                                    "titulo": "One Piece Editado Pelo Uploader",
                                    "sinopse": "Tentativa de edição sem permissão de moderador",
                                    "autor": "Eiichiro Oda",
                                    "artista": "Eiichiro Oda",
                                    "tipo": "MANGA",
                                    "status": "HIATO"
                                }
                                """;

                mockMvc.perform(put("/api/v1/catalogo/obras/" + obraCriada.id())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(jsonEdicao))
                                .andExpect(status().isForbidden());
        }

        @Test
        @WithMockUser(roles = "MODERADOR")
        void devePermitirQueModeradorCompleteEAtualizeMetadadosDeObraExistente() throws Exception {
                DadoObraResposta obraCriada = obraServico.cadastrar(new DadosCadastroObra(
                                "Berserk",
                                null,
                                null,
                                null,
                                TipoObra.MANGA,
                                StatusObra.EM_LANCAMENTO));

                String jsonModeracao = """
                                {
                                    "titulo": "Berserk",
                                    "sinopse": "A jornada de Guts, o Espadachim Negro.",
                                    "autor": "Kentaro Miura",
                                    "artista": "Studio Gaga",
                                    "tipo": "MANGA",
                                    "status": "HIATO"
                                }
                                """;

                mockMvc.perform(put("/api/v1/catalogo/obras/" + obraCriada.id())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(jsonModeracao))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.sinopse").value("A jornada de Guts, o Espadachim Negro."))
                                .andExpect(jsonPath("$.autor").value("Kentaro Miura"))
                                .andExpect(jsonPath("$.artista").value("Studio Gaga"))
                                .andExpect(jsonPath("$.status").value("HIATO"));
        }

        @Test
        void devePermitirQueVisitanteNaoLogadoListeEBusqueObraPorSlug() throws Exception {
                obraServico.cadastrar(new DadosCadastroObra(
                                "Vagabond",
                                "A história de Miyamoto Musashi.",
                                "Takehiko Inoue",
                                "Takehiko Inoue",
                                TipoObra.MANGA,
                                StatusObra.HIATO));

                // 1. Visitante lista com filtro de título
                mockMvc.perform(get("/api/v1/catalogo/obras")
                                .param("titulo", "vaga"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.content[0].titulo").value("Vagabond"))
                                .andExpect(jsonPath("$.content[0].slug").value("vagabond"));

                // 2. Visitante acessa detalhes pelo slug
                mockMvc.perform(get("/api/v1/catalogo/obras/vagabond"))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.titulo").value("Vagabond"))
                                .andExpect(jsonPath("$.autor").value("Takehiko Inoue"));
        }

        @Test
        @WithMockUser(roles = "MODERADOR")
        void devePermitirQueModeradoresCrieGenerosEVinculeAObra() throws Exception {
                String jsonGenero = """
                                {
                                        "nome": "Fantasia Sombria"
                                }
                                """;
                mockMvc.perform(post("/api/v1/catalogo/obras/generos")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(jsonGenero))
                                .andExpect(status().isCreated())
                                .andExpect(jsonPath("$.nome").value("Fantasia Sombria"))
                                .andExpect(jsonPath("$.slug").value("fantasia-sombria"));
                DadosGeneroResposta generoAction = obraServico.cadastrarGenero(new DadosCadastroGenero("Ação"));
                DadoObraResposta obra = obraServico.cadastrar(new DadosCadastroObra(
                                "Claymore",
                                null,
                                "Norihiro Yagi",
                                "Norihiro Yagi",
                                TipoObra.MANGA,
                                StatusObra.FINALIZADA));

                String jsonIdsGeneros = "[\"" + generoAction.id() + "\"]";
                mockMvc.perform(put("/api/v1/catalogo/obras/" + obra.id() + "/generos")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(jsonIdsGeneros))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.generos[0].nome").value("Ação"))
                                .andExpect(jsonPath("$.generos[0].slug").value("acao"));
        }

        @Test
        @WithMockUser(roles = "UPLOADER")
        void deveAceitarCapaPngValidadeERejeitarArquivoMaliciosoDisfarcadoDePng() throws Exception {
                DadoObraResposta obra = obraServico.cadastrar(new DadosCadastroObra(
                                "Hunter x Hunter",
                                null,
                                "Yoshiro Togashi",
                                "Yoshiro Togashi",
                                TipoObra.MANGA,
                                StatusObra.HIATO));
                // 1. Magic Bytes reais de um cabeçalho PNG (89 50 4E 47 0D 0A 1A 0A + 4 bytes)
                byte[] bytesPngValido = new byte[] {
                                (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D
                };
                MockMultipartFile arquivoPngReal = new MockMultipartFile(
                                "arquivo",
                                "capa-hxh.png",
                                MediaType.IMAGE_PNG_VALUE,
                                bytesPngValido);
                mockMvc.perform(multipart(HttpMethod.PATCH, "/api/v1/catalogo/obras/" + obra.id() + "/capa")
                                .file(arquivoPngReal))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.urlCapa",
                                                containsString("https://cdn.yomira.com/capas/" + obra.id() + "/")))
                                .andExpect(jsonPath("$.urlCapa", containsString(".png")));
                // 2. Arquivo malicioso (texto/script) disfarçado com extensão .png e
                // Content-Type image/png
                MockMultipartFile arquivoMalicioso = new MockMultipartFile(
                                "arquivo",
                                "exploit.png",
                                MediaType.IMAGE_PNG_VALUE,
                                "<script>alert('xss')</script>".getBytes());
                mockMvc.perform(multipart(HttpMethod.PATCH, "/api/v1/catalogo/obras/" + obra.id() + "/capa")
                                .file(arquivoMalicioso))
                                .andExpect(status().isUnprocessableEntity())
                                .andExpect(jsonPath("$.status").value(422));
        }

}
