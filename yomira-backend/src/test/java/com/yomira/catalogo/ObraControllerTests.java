package com.yomira.catalogo;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;

import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.yomira.identidade.DadosCadastroUsuario;
import com.yomira.identidade.DadosLoginUsuario;
import com.yomira.identidade.DadosUsuarioResposta;
import com.yomira.identidade.PapelUsuario;
import com.yomira.identidade.UsuarioServico;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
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

        @Autowired
        private UsuarioServico usuarioServico;

        private String gerarToken(String email, PapelUsuario papel) {
                DadosUsuarioResposta criado = usuarioServico.cadastrar(
                                new DadosCadastroUsuario("Usuario Teste", email, "SenhaSegura123!"));

                if (papel != PapelUsuario.LEITOR) {
                        usuarioServico.alterarPapel(criado.id(), papel);
                }
                return usuarioServico.autenticar(
                                new DadosLoginUsuario(email, "SenhaSegura123!")).accessToken();
        }

        @Test
        void devePermitirQueUploaderCadastreNovaObraEGereSlugSanitizado() throws Exception {
                String token = gerarToken("uploader1@yomira.com", PapelUsuario.UPLOADER);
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
                                .header("Authorization", "Bearer " + token)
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
        void deveBloquearCadastroDeObraPorLeitorComumCom403Forbidden() throws Exception {
                String token = gerarToken("leitor@yomira.com", PapelUsuario.LEITOR);
                String jsonNovaObra = """
                                {
                                    "titulo": "Obra Não Autorizada",
                                    "tipo": "MANGA",
                                    "status": "EM_LANCAMENTO"
                                }
                                """;

                mockMvc.perform(post("/api/v1/catalogo/obras")
                                .header("Authorization", "Bearer " + token)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(jsonNovaObra))
                                .andExpect(status().isForbidden());
        }

        @Test
        void deveBloquearEdicaoDeMetadadosPorUploaderRespeitandoSegregacaoDeFuncoes() throws Exception {
                String token = gerarToken("uploader2@yomira.com", PapelUsuario.UPLOADER);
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
                                .header("Authorization", "Bearer " + token)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(jsonEdicao))
                                .andExpect(status().isForbidden());
        }

        @Test
        void devePermitirQueModeradorCompleteEAtualizeMetadadosDeObraExistente() throws Exception {
                String token = gerarToken("moderador@yomira.com", PapelUsuario.MODERADOR);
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
                                .header("Authorization", "Bearer " + token)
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
        void devePermitirQueModeradoresCrieGenerosEVinculeAObra() throws Exception {
                String token = gerarToken("moderador2@yomira.com", PapelUsuario.MODERADOR);
                String jsonGenero = """
                                {
                                        "nome": "Fantasia Sombria"
                                }
                                """;
                mockMvc.perform(post("/api/v1/catalogo/obras/generos")
                                .contentType(MediaType.APPLICATION_JSON).header("Authorization", "Bearer " + token)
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
                                .contentType(MediaType.APPLICATION_JSON).header("Authorization", "Bearer " + token)
                                .content(jsonIdsGeneros))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.generos[0].nome").value("Ação"))
                                .andExpect(jsonPath("$.generos[0].slug").value("acao"));
        }

        @Test
        void deveAceitarCapaPngValidadeERejeitarArquivoMaliciosoDisfarcadoDePng() throws Exception {
                String tokenUploader = gerarToken("uploader3@yomira.com", PapelUsuario.UPLOADER);
                String tokenModerador = gerarToken("moderador-capa@yomira.com", PapelUsuario.MODERADOR);

                DadoObraResposta obra = obraServico.cadastrar(new DadosCadastroObra(
                                "Hunter x Hunter",
                                null,
                                "Yoshiro Togashi",
                                "Yoshiro Togashi",
                                TipoObra.MANGA,
                                StatusObra.HIATO));

                // 1. Arquivo malicioso (script) disfarçado de .png em obra ainda sem capa ->
                // 422
                MockMultipartFile arquivoMalicioso = new MockMultipartFile(
                                "arquivo",
                                "exploit.png",
                                MediaType.IMAGE_PNG_VALUE,
                                "<script>alert('xss')</script>".getBytes());
                mockMvc.perform(multipart(HttpMethod.PATCH, "/api/v1/catalogo/obras/" + obra.id() + "/capa")
                                .file(arquivoMalicioso).header("Authorization", "Bearer " + tokenUploader))
                                .andExpect(status().isUnprocessableEntity())
                                .andExpect(jsonPath("$.status").value(422));

                // 2. Uploader define a primeira capa válida (obra estava sem capa) -> 200 OK
                byte[] bytesPngValido = new byte[] {
                                (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D
                };
                MockMultipartFile arquivoPngReal = new MockMultipartFile(
                                "arquivo",
                                "capa-hxh.png",
                                MediaType.IMAGE_PNG_VALUE,
                                bytesPngValido);
                mockMvc.perform(multipart(HttpMethod.PATCH, "/api/v1/catalogo/obras/" + obra.id() + "/capa")
                                .file(arquivoPngReal).header("Authorization", "Bearer " + tokenUploader))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.urlCapa",
                                                containsString("yomira-capas/" + obra.id() + "/")))
                                .andExpect(jsonPath("$.urlCapa", containsString(".png")));

                // 3. Uploader tenta sobrescrever capa já existente via PATCH (422) ou PUT (403)
                mockMvc.perform(multipart(HttpMethod.PATCH, "/api/v1/catalogo/obras/" + obra.id() + "/capa")
                                .file(arquivoPngReal).header("Authorization", "Bearer " + tokenUploader))
                                .andExpect(status().isUnprocessableEntity());

                mockMvc.perform(multipart(HttpMethod.PUT, "/api/v1/catalogo/obras/" + obra.id() + "/capa")
                                .file(arquivoPngReal).header("Authorization", "Bearer " + tokenUploader))
                                .andExpect(status().isForbidden());

                // 4. Moderador consegue substituir a capa via PUT -> 200 OK
                mockMvc.perform(multipart(HttpMethod.PUT, "/api/v1/catalogo/obras/" + obra.id() + "/capa")
                                .file(arquivoPngReal).header("Authorization", "Bearer " + tokenModerador))
                                .andExpect(status().isOk());
        }

        @Test
        void devePermitirExclusaoDefinitivaApenasParaAdministradorComAuditoria() throws Exception {
                String tokenModerador = gerarToken("mod-exclusao@yomira.com", PapelUsuario.MODERADOR);
                String tokenAdmin = gerarToken("admin-exclusao@yomira.com", PapelUsuario.ADMINISTRADOR);

                DadoObraResposta obra = obraServico.cadastrar(new DadosCadastroObra(
                                "Obra Para Excluir",
                                "Sinopse temporária.",
                                "Autor Teste",
                                "Artista Teste",
                                TipoObra.MANGA,
                                StatusObra.EM_LANCAMENTO));

                // 1. MODERADOR não pode excluir definitivamente -> 403 Forbidden
                mockMvc.perform(delete("/api/v1/catalogo/obras/" + obra.id())
                                .header("Authorization", "Bearer " + tokenModerador))
                                .andExpect(status().isForbidden());

                // 2. ADMINISTRADOR exclui definitivamente -> 204 No Content
                String jsonMotivo = """
                                {
                                        "motivo": "Obra duplicada cadastrada por engano."
                                }
                                """;
                mockMvc.perform(delete("/api/v1/catalogo/obras/" + obra.id())
                                .header("Authorization", "Bearer " + tokenAdmin)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(jsonMotivo))
                                .andExpect(status().isNoContent());

                // 3. Obra não existe mais nem para o ADMINISTRADOR -> 404 Not Found
                mockMvc.perform(get("/api/v1/catalogo/obras/id/" + obra.id())
                                .header("Authorization", "Bearer " + tokenAdmin))
                                .andExpect(status().isNotFound());

                // 4. Trilha forense registrou EXCLUSAO_OBRA
                mockMvc.perform(get("/api/v1/administracao/auditoria")
                                .header("Authorization", "Bearer " + tokenAdmin))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.content[0].acao").value("EXCLUSAO_OBRA"));
        }
}
