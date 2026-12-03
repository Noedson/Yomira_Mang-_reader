package com.yomira.administracao;

import java.time.Instant;
import java.util.UUID;

import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import org.springframework.context.event.EventListener;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.yomira.compartilhado.EventoAuditoriaModeracao;
import com.yomira.compartilhado.tratamentoDeExcecao.RegraDeNegocioExcecao;
import com.yomira.identidade.DadosUsuarioAdminResposta;
import com.yomira.identidade.PapelUsuario;
import com.yomira.identidade.Usuario;
import com.yomira.identidade.UsuarioServico;
import com.yomira.notificacoes.NotificacoesServico;
import com.yomira.notificacoes.TipoNotificacao;

@Service
public class AdministracaoServico {

    private final ConfiguracaoPlataformaRepositorio configuracaoRepositorio;
    private final LogAuditoriaAdminRepositorio auditoriaRepositorio;
    private final UsuarioServico usuarioServico;
    private final NotificacoesServico notificacoesServico;
    private volatile ModoOperacaoPlataforma modoEmCache;

    public AdministracaoServico(
            ConfiguracaoPlataformaRepositorio configuracaoRepositorio,
            LogAuditoriaAdminRepositorio auditoriaRepositorio,
            UsuarioServico usuarioServico,
            NotificacoesServico notificacoesServico) {
        this.configuracaoRepositorio = configuracaoRepositorio;
        this.auditoriaRepositorio = auditoriaRepositorio;
        this.usuarioServico = usuarioServico;
        this.notificacoesServico = notificacoesServico;
    }

    @Transactional(readOnly = true)
    public ModoOperacaoPlataforma obterModoAtual() {
        ModoOperacaoPlataforma cache = this.modoEmCache;
        if (cache != null) {
            return cache;
        }

        ModoOperacaoPlataforma modoDoBanco = configuracaoRepositorio.findById(ConfiguracaPlataforma.ID_UNICO)
                .map(ConfiguracaPlataforma::getModoOperacaoPlataforma)
                .orElse(ModoOperacaoPlataforma.LIVRE);

        this.modoEmCache = modoDoBanco;
        return modoDoBanco;
    }

    @Transactional(readOnly = true)
    public DadosConfiguracaoPlataformaResposta obterConfiguracaoPlataforma() {
        ConfiguracaPlataforma config = configuracaoRepositorio.findById(ConfiguracaPlataforma.ID_UNICO)
                .orElseGet(() -> new ConfiguracaPlataforma(ModoOperacaoPlataforma.LIVRE, null));
        return DadosConfiguracaoPlataformaResposta.resposta(config);
    }

    @Transactional
    public DadosConfiguracaoPlataformaResposta alterarModoPlataforma(
            Usuario adminResponsavel,
            DadosModoAlteracaoPlataforma dados) {
        ConfiguracaPlataforma config = configuracaoRepositorio.findById(ConfiguracaPlataforma.ID_UNICO)
                .orElseGet(() -> configuracaoRepositorio.save(
                        new ConfiguracaPlataforma(ModoOperacaoPlataforma.LIVRE, adminResponsavel.getId())));

        ModoOperacaoPlataforma modoAnterior = config.getModoOperacaoPlataforma();
        config.alterarModo(dados.modo(), adminResponsavel.getId());
        this.modoEmCache = dados.modo();
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCompletion(int status) {
                    if (status == TransactionSynchronization.STATUS_ROLLED_BACK) {
                        modoEmCache = null;
                    }
                }
            });
        }

        registrarAuditoria(
                adminResponsavel.getId(),
                null,
                TipoAcaoAuditoria.ALTERACAO_MODO_PLATAFORMA,
                "Modo da plataforma alterado de " + modoAnterior + " para " + dados.modo()
                        + formatarMotivo(dados.motivo()));

        return DadosConfiguracaoPlataformaResposta.resposta(config);
    }

    @Transactional
    public DadosUsuarioAdminResposta suspenderUsuario(
            Usuario responsavel,
            UUID alvoId,
            DadosSuspensaoUsuario dados) {
        validarNaoAutoModificacao(responsavel, alvoId, "Você não pode suspender a própria conta.");
        DadosUsuarioAdminResposta alvo = usuarioServico.buscarParaAdministracao(alvoId);
        String motivo = dados != null ? dados.motivo() : null;

        validarHierarquiaEMotivoModeracao(responsavel, alvo, motivo);

        DadosUsuarioAdminResposta atualizado = usuarioServico.alterarStatusAtivo(alvoId, false);
        String textoMotivo = formatarMotivo(motivo);

        registrarAuditoria(
                responsavel.getId(),
                alvoId,
                TipoAcaoAuditoria.SUSPENSAO_USUARIO,
                "Conta suspensa por " + responsavel.getPapel() + textoMotivo);

        notificacoesServico.enviarNotificacao(
                alvoId,
                null,
                TipoNotificacao.MODERACAO,
                "Sua conta foi suspensa" + textoMotivo);

        return atualizado;
    }

    @Transactional
    public DadosUsuarioAdminResposta reativarUsuario(
            Usuario responsavel,
            UUID alvoId,
            DadosSuspensaoUsuario dados) {
        validarNaoAutoModificacao(responsavel, alvoId, "Você não pode alterar o status da própria conta.");
        DadosUsuarioAdminResposta alvo = usuarioServico.buscarParaAdministracao(alvoId);
        String motivo = dados != null ? dados.motivo() : null;

        validarHierarquiaEMotivoModeracao(responsavel, alvo, motivo);

        DadosUsuarioAdminResposta atualizado = usuarioServico.alterarStatusAtivo(alvoId, true);
        String textoMotivo = formatarMotivo(motivo);

        registrarAuditoria(
                responsavel.getId(),
                alvoId,
                TipoAcaoAuditoria.REATIVACAO_USUARIO,
                "Conta reativada por " + responsavel.getPapel() + textoMotivo);

        notificacoesServico.enviarNotificacao(
                alvoId,
                null,
                TipoNotificacao.MODERACAO,
                "Sua conta foi reativada" + textoMotivo);

        return atualizado;
    }

    @Transactional
    public DadosUsuarioAdminResposta alterarPapelUsuario(
            Usuario adminResponsavel,
            UUID alvoId,
            DadosAlteracaoPapel dados) {
        validarNaoAutoModificacao(adminResponsavel, alvoId, "Você não pode alterar o próprio papel.");
        DadosUsuarioAdminResposta alvo = usuarioServico.buscarParaAdministracao(alvoId);
        if (alvo.papel() == PapelUsuario.ADMINISTRADOR) { // * Não sei se o
                                                          // moderador pode
                                                          // mudar papel (vou
                                                          // deixar como
                                                          // segurança (ou
                                                          // talvez vamos ter
                                                          // um papel acima do
                                                          // admistrador (Dono
                                                          // ou
                                                          // Desenvolvedor)))
                                                          // */
            throw new RegraDeNegocioExcecao("Não é permitido alterar o rebaixar o papel do Outro Administrador");
        }

        DadosUsuarioAdminResposta atualizado = usuarioServico.alterarPapel(alvoId, dados.novoPapel());

        registrarAuditoria(
                adminResponsavel.getId(),
                alvoId,
                TipoAcaoAuditoria.ALTERACAO_PAPEL,
                "Papel alterado de " + alvo.papel() + " para " + dados.novoPapel() + formatarMotivo(dados.motivo()));

        return atualizado;
    }

    @Transactional
    public DadosUsuarioAdminResposta definirApoioUsuario(
            Usuario adminResponsavel,
            UUID alvoId,
            DadosConcessaoApoio dados) {
        if (dados.apoiadorAte() != null && dados.apoiadorAte().isBefore(Instant.now())) {
            throw new RegraDeNegocioExcecao("A data de expiração do apoio deve ser uma data futura.");
        }
        DadosUsuarioAdminResposta atualizado = usuarioServico.definirApoiadorAte(alvoId, dados.apoiadorAte());

        String descricaoApoio = (dados.apoiadorAte() != null)
                ? "Apoio concedido até " + dados.apoiadorAte()
                : "Apoio revogado";

        registrarAuditoria(
                adminResponsavel.getId(),
                alvoId,
                TipoAcaoAuditoria.ALTERACAO_APOIO,
                descricaoApoio);

        return atualizado;
    }

    @Transactional(readOnly = true)
    public Page<DadosUsuarioAdminResposta> listarUsuarios(Pageable paginacao) {
        return usuarioServico.listarParaAdministracao(paginacao);
    }

    @Transactional(readOnly = true)
    public Page<DadosLogAuditoriaResposta> listarAuditoria(Pageable paginacao) {
        return auditoriaRepositorio.findAllByOrderByCriadoEmDesc(paginacao)
                .map(DadosLogAuditoriaResposta::resposta);
    }

    @Transactional
    public void registrarAuditoriaConteudoModerado(
            Usuario responsavel,
            TipoAcaoAuditoria acao,
            String descricaoBase,
            String motivo) {
        if (responsavel.getPapel() == PapelUsuario.MODERADOR && (motivo == null || motivo.isBlank())) {
            throw new RegraDeNegocioExcecao("O motivo é obrigatório para ações executadas pela Moderação");
        }

        String detalhes = descricaoBase + " por " + responsavel.getPapel() + formatarMotivo(motivo);
        registrarAuditoria(responsavel.getId(), null, acao, detalhes);
    }

    @EventListener
    public void aoReceberAuditoriaModeracao(EventoAuditoriaModeracao evento) {
        if (evento.motivoObrigatorio() && (evento.motivo() == null || evento.motivo().isBlank())) {
            throw new RegraDeNegocioExcecao("O motivo é obrigatório para ações executadas pela Moderação.");
        }

        TipoAcaoAuditoria acao = TipoAcaoAuditoria.valueOf(evento.acao());
        String detalhes = evento.descricaoBase() + " por " + evento.papelResponsavel()
                + formatarMotivo(evento.motivo());
        registrarAuditoria(evento.responsavelId(), null, acao, detalhes);
    }

    // --- Regras Auxiliares de Governança e Segurança ---

    private void validarNaoAutoModificacao(Usuario responsavel, UUID alvoId, String mensagem) {
        if (responsavel.getId().equals(alvoId)) {
            throw new RegraDeNegocioExcecao(mensagem);
        }
    }

    private void validarHierarquiaEMotivoModeracao(
            Usuario responsavel,
            DadosUsuarioAdminResposta alvo,
            String motivo) {
        if (responsavel.getPapel() == PapelUsuario.MODERADOR) {
            if (alvo.papel() == PapelUsuario.MODERADOR || alvo.papel() == PapelUsuario.ADMINISTRADOR) {
                throw new RegraDeNegocioExcecao(
                        "Moderadores não possuem permissão para suspender ou reativar outros Moderadores ou Administradores.");
            }
            if (motivo == null || motivo.isBlank()) {
                throw new RegraDeNegocioExcecao("O motivo é obrigatório para ações executadas pela Moderação.");
            }
        } else if (alvo.papel() == PapelUsuario.ADMINISTRADOR) {
            throw new RegraDeNegocioExcecao("Não é permitido suspender outro Administrador diretamente.");
        }
    }

    private String formatarMotivo(String motivo) {
        if (motivo == null || motivo.isBlank()) {
            return " (sem motivo informado — ação direta da Administração)";
        }
        return ". Motivo: " + motivo.trim();
    }

    private void registrarAuditoria(
            UUID responsavelId,
            UUID alvoUsuarioId,
            TipoAcaoAuditoria acao,
            String detalhes) {
        String detalhesSeguro = detalhes.length() > 500 ? detalhes.substring(0, 500) : detalhes;
        auditoriaRepositorio.save(new LogAuditoriaAdmin(responsavelId, alvoUsuarioId, acao, detalhesSeguro));
    }

}