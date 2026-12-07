package com.yomira.administracao;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import com.yomira.catalogo.DadosCadastroObra;
import com.yomira.catalogo.ObraServico;
import com.yomira.catalogo.StatusObra;
import com.yomira.catalogo.TipoObra;
import com.yomira.identidade.DadosCadastroUsuario;
import com.yomira.identidade.DadosLoginUsuario;
import com.yomira.identidade.DadosUsuarioResposta;
import com.yomira.identidade.PapelUsuario;
import com.yomira.identidade.UsuarioServico;

@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class AdministracaoControllerTests {

        private static final String ROTA_ADMIN = "/api/v1/administracao";

        @Autowired
        private MockMvc mockMvc;

        @Autowired
        private UsuarioServico usuarioServico;

        @Autowired
        private ObraServico obraServico;

        private record ContaTeste(UUID id, String token) {
        }

        private ContaTeste criarContaComPapel(String nome, String email, PapelUsuario papel) {
                DadosUsuarioResposta criado = usuarioServico.cadastrar(
                                new DadosCadastroUsuario(nome, email, "SenhaForte123!"));
                if (papel != PapelUsuario.LEITOR) {
                        usuarioServico.alterarPapel(criado.id(), papel);
                }
                String token = usuarioServico.autenticar(
                                new DadosLoginUsuario(email, "SenhaForte123!")).accessToken();
                return new ContaTeste(criado.id(), token);
        }

        @Test
        void deveAplicarHierarquiaMotivoContextualRevogarJwtInstantaneamenteEGerarAuditoria() throws Exception {
                ContaTeste admin = criarContaComPapel("Admin", "admin@yomira.com", PapelUsuario.ADMINISTRADOR);
                ContaTeste mod1 = criarContaComPapel("Mod 1", "mod1@yomira.com", PapelUsuario.MODERADOR);
                ContaTeste mod2 = criarContaComPapel("Mod 2", "mod2@yomira.com", PapelUsuario.MODERADOR);
                ContaTeste leitor = criarContaComPapel("Leitor", "leitor@yomira.com", PapelUsuario.LEITOR);

                // 1. Anti-Lockout: Admin não pode suspender a si mesmo -> 422
                mockMvc.perform(patch(ROTA_ADMIN + "/usuarios/" + admin.id() + "/suspender")
                                .header("Authorization", "Bearer " + admin.token()))
                                .andExpect(status().isUnprocessableEntity());

                // 2. Hierarquia: Moderador não pode suspender outro Moderador -> 422
                mockMvc.perform(patch(ROTA_ADMIN + "/usuarios/" + mod2.id() + "/suspender")
                                .header("Authorization", "Bearer " + mod1.token())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                                {"motivo": "Tentativa indevida"}
                                                """))
                                .andExpect(status().isUnprocessableEntity());

                // 3. Regra Contextual: Moderador tentando suspender SEM motivo -> 422
                mockMvc.perform(patch(ROTA_ADMIN + "/usuarios/" + leitor.id() + "/suspender")
                                .header("Authorization", "Bearer " + mod1.token())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("{}"))
                                .andExpect(status().isUnprocessableEntity());

                // 4. Moderador suspende Leitor COM motivo -> 200 OK
                mockMvc.perform(patch(ROTA_ADMIN + "/usuarios/" + leitor.id() + "/suspender")
                                .header("Authorization", "Bearer " + mod1.token())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                                {"motivo": "Spam reincidente nos comentários"}
                                                """))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.ativo").value(false));

                // 5. Revogação instantânea: JWT antigo do Leitor suspenso para de funcionar na
                // hora -> 403!
                mockMvc.perform(get("/api/v1/identidade/usuario/meuPerfil")
                                .header("Authorization", "Bearer " + leitor.token()))
                                .andExpect(status().isForbidden());

                // 6. RBAC estrito: Moderador NÃO acessa auditoria nem troca papéis -> 403
                // Forbidden
                mockMvc.perform(get(ROTA_ADMIN + "/auditoria")
                                .header("Authorization", "Bearer " + mod1.token()))
                                .andExpect(status().isForbidden());

                // 7. Soberania do Admin: reativa e depois suspende Leitor SEM precisar enviar
                // motivo!
                mockMvc.perform(patch(ROTA_ADMIN + "/usuarios/" + leitor.id() + "/reativar")
                                .header("Authorization", "Bearer " + admin.token()))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.ativo").value(true));

                mockMvc.perform(patch(ROTA_ADMIN + "/usuarios/" + leitor.id() + "/suspender")
                                .header("Authorization", "Bearer " + admin.token()))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.ativo").value(false));

                // 8. Admin consulta a trilha forense imutável de auditoria -> 3 eventos
                // registrados
                mockMvc.perform(get(ROTA_ADMIN + "/auditoria")
                                .header("Authorization", "Bearer " + admin.token()))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.content[0].acao").value("SUSPENSAO_USUARIO"))
                                .andExpect(jsonPath("$.content[1].acao").value("REATIVACAO_USUARIO"))
                                .andExpect(jsonPath("$.content[2].acao").value("SUSPENSAO_USUARIO"));
        }

        @Test
        void deveControlarOsQuatroModosDaPlataformaSemDeadlockNoLogin() throws Exception {
                ContaTeste admin = criarContaComPapel("Admin", "admin.modo@yomira.com", PapelUsuario.ADMINISTRADOR);
                ContaTeste moderador = criarContaComPapel("Moderador", "mod.modo@yomira.com", PapelUsuario.MODERADOR);
                ContaTeste uploader = criarContaComPapel("Uploader", "up.modo@yomira.com", PapelUsuario.UPLOADER);
                ContaTeste apoiador = criarContaComPapel("Apoiador", "vip@yomira.com", PapelUsuario.LEITOR);
                ContaTeste leitorComum = criarContaComPapel("Comum", "comum@yomira.com", PapelUsuario.LEITOR);

                obraServico.cadastrar(new DadosCadastroObra(
                                "Berserk", "Dark Fantasy", "Kentaro Miura", "Kentaro Miura", TipoObra.MANGA,
                                StatusObra.EM_LANCAMENTO));

                // Concede 30 dias de apoio ao leitor Apoiador via endpoint administrativo
                String expiraEm = Instant.now().plus(30, ChronoUnit.DAYS).toString();
                mockMvc.perform(patch(ROTA_ADMIN + "/usuarios/" + apoiador.id() + "/apoio")
                                .header("Authorization", "Bearer " + admin.token())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                                {"apoiadorAte": "%s"}
                                                """.formatted(expiraEm)))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.apoiadorAtivo").value(true));

                // --- MODO RESTRITO (Apenas Apoiadores + Equipe) ---
                mockMvc.perform(put(ROTA_ADMIN + "/modo-plataforma")
                                .header("Authorization", "Bearer " + admin.token())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                                {"modo": "RESTRITO", "motivo": "Acesso antecipado para apoiadores"}
                                                """))
                                .andExpect(status().isOk());

                mockMvc.perform(get("/api/v1/catalogo/obras"))
                                .andExpect(status().isForbidden()); // Visitante barrado!
                mockMvc.perform(get("/api/v1/catalogo/obras")
                                .header("Authorization", "Bearer " + leitorComum.token()))
                                .andExpect(status().isForbidden()); // Leitor comum barrado!
                mockMvc.perform(get("/api/v1/catalogo/obras")
                                .header("Authorization", "Bearer " + apoiador.token()))
                                .andExpect(status().isOk()); // Apoiador passa!

                // --- MODO SUPER_RESTRITO (Moderação + Uploader; bloqueia Apoiadores) ---
                mockMvc.perform(put(ROTA_ADMIN + "/modo-plataforma")
                                .header("Authorization", "Bearer " + admin.token())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                                {"modo": "SUPER_RESTRITO"}
                                                """))
                                .andExpect(status().isOk());

                mockMvc.perform(get("/api/v1/catalogo/obras")
                                .header("Authorization", "Bearer " + apoiador.token()))
                                .andExpect(status().isForbidden()); // Apoiador agora barrado!
                mockMvc.perform(get("/api/v1/catalogo/obras")
                                .header("Authorization", "Bearer " + uploader.token()))
                                .andExpect(status().isOk()); // Uploader passa!

                // --- MODO HIPER_RESTRITO (Apenas Moderação; EXCLUI Uploader!) ---
                mockMvc.perform(put(ROTA_ADMIN + "/modo-plataforma")
                                .header("Authorization", "Bearer " + admin.token())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                                {"modo": "HIPER_RESTRITO", "motivo": "Manutenção crítica de segurança"}
                                                """))
                                .andExpect(status().isOk());

                mockMvc.perform(get("/api/v1/catalogo/obras")
                                .header("Authorization", "Bearer " + uploader.token()))
                                .andExpect(status().isForbidden()); // Uploader barrado no HIPER_RESTRITO!
                mockMvc.perform(get("/api/v1/catalogo/obras")
                                .header("Authorization", "Bearer " + moderador.token()))
                                .andExpect(status().isOk()); // Moderador passa!

                // Anti-Deadlock: Login continua aberto mesmo em HIPER_RESTRITO para Admin
                // renovar token!
                mockMvc.perform(post("/api/v1/identidade/usuario/login")
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                                {"email": "admin.modo@yomira.com", "senha": "SenhaForte123!"}
                                                """))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.accessToken").isNotEmpty());

                // Admin restaura a plataforma de volta ao modo LIVRE
                mockMvc.perform(put(ROTA_ADMIN + "/modo-plataforma")
                                .header("Authorization", "Bearer " + admin.token())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content("""
                                                {"modo": "LIVRE", "motivo": "Fim da janela de manutenção"}
                                                """))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.modoOperacao").value("LIVRE"));
        }

        @Test
        void deveRestringirMetricasDoActuatorApenasParaAdministrador() throws Exception {
                ContaTeste leitor = criarContaComPapel("Leitor Metrica", "leitor.metrica@yomira.com",
                                PapelUsuario.LEITOR);
                ContaTeste moderador = criarContaComPapel("Mod Metrica", "mod.metrica@yomira.com",
                                PapelUsuario.MODERADOR);
                ContaTeste admin = criarContaComPapel("Admin Metrica", "admin.metrica@yomira.com",
                                PapelUsuario.ADMINISTRADOR);

                // 1. Visitante não autenticado recebe 403
                mockMvc.perform(get("/actuator/metrics"))
                                .andExpect(status().isForbidden());
                mockMvc.perform(get("/actuator/metrics/process.cpu.usage"))
                                .andExpect(status().isForbidden());

                // 2. LEITOR e MODERADOR recebem 403
                mockMvc.perform(get("/actuator/metrics/process.cpu.usage")
                                .header("Authorization", "Bearer " + leitor.token()))
                                .andExpect(status().isForbidden());
                mockMvc.perform(get("/actuator/metrics/process.cpu.usage")
                                .header("Authorization", "Bearer " + moderador.token()))
                                .andExpect(status().isForbidden());

                // 3. ADMINISTRADOR acessa CPU e Memória com 200 OK
                mockMvc.perform(get("/actuator/metrics/process.cpu.usage")
                                .header("Authorization", "Bearer " + admin.token()))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.name").value("process.cpu.usage"))
                                .andExpect(jsonPath("$.measurements[0].value").isNumber());

                mockMvc.perform(get("/actuator/metrics/jvm.memory.used")
                                .header("Authorization", "Bearer " + admin.token()))
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.name").value("jvm.memory.used"))
                                .andExpect(jsonPath("$.measurements[0].value").isNumber());
        }

}