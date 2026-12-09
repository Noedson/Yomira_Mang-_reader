package com.yomira.notificacoes;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.yomira.biblioteca.BibliotecaServico;
import com.yomira.catalogo.DadoObraResposta;
import com.yomira.catalogo.ObraServico;
import com.yomira.compartilhado.tratamentoDeExcecao.RecursoNaoEncontradoExcecao;

@Service
public class NotificacoesServico {

        private final NotificacoesRepositorio notificacoesRepositorio;
        private final BibliotecaServico bibliotecaServico;
        private final ObraServico obraServico;

        public NotificacoesServico(
                        NotificacoesRepositorio notificacoesRepositorio,
                        BibliotecaServico bibliotecaServico,
                        ObraServico obraServico) {
                this.notificacoesRepositorio = notificacoesRepositorio;
                this.bibliotecaServico = bibliotecaServico;
                this.obraServico = obraServico;
        }

        @Transactional
        public void notificarNovoCapitulo(UUID obraId, UUID capituloId, BigDecimal numeroCapitulo,
                        String tituloCapitulo) {
                List<UUID> seguidores = bibliotecaServico.listarUsuarioQueAcompanhaObra(obraId);
                if (seguidores.isEmpty()) {
                        return;
                }

                DadoObraResposta obra = obraServico.buscarPorId(obraId);
                String numeroFormatado = numeroCapitulo.stripTrailingZeros().toPlainString();
                String mensagem = (tituloCapitulo != null && !tituloCapitulo.isBlank())
                                ? "[" + obra.titulo() + "] Novo capítulo " + numeroFormatado + " disponível: "
                                                + tituloCapitulo
                                : "[" + obra.titulo() + "] Novo capítulo " + numeroFormatado + " disponível!";

                List<Notificacoes> novasNotificacoes = seguidores.stream()
                                .map(seguidorId -> new Notificacoes(seguidorId, obraId, capituloId,
                                                TipoNotificacao.NOVO_CAPITULO, mensagem))
                                .toList();

                notificacoesRepositorio.saveAll(novasNotificacoes);
        }

        @Transactional
        public void notificarNovosCapitulosEmMassa(
                        UUID obraId,
                        UUID capituloId,
                        int quantidade,
                        BigDecimal numeroInicial,
                        BigDecimal numeroFinal) {
                if (quantidade <= 0) {
                        return;
                }

                List<UUID> seguidores = bibliotecaServico.listarUsuarioQueAcompanhaObra(obraId);

                if (seguidores.isEmpty()) {
                        return;
                }

                DadoObraResposta obra = obraServico.buscarPorId(obraId);
                String inicioFormato = numeroInicial.stripTrailingZeros().toPlainString();
                String fimFormatado = numeroFinal.stripTrailingZeros().toPlainString();

                String mensagem = (quantidade == 1)
                                ? "[ " + obra.titulo() + " ] Novo capítulo " + inicioFormato + " disponivel"
                                : "[" + obra.titulo() + "]" + quantidade + " novos capítulos disponiveis (Cap. "
                                                + inicioFormato + " ao " + fimFormatado + ")";

                List<Notificacoes> novasNotificacoes = seguidores.stream()
                                .map(seguidorId -> new Notificacoes(seguidorId, obraId, capituloId,
                                                TipoNotificacao.NOVO_CAPITULO, mensagem))
                                .toList();

                notificacoesRepositorio.saveAll(novasNotificacoes);
        }

        @Transactional
        public DadosNotificacaoResposta enviarNotificacao(
                        UUID usuarioId,
                        UUID obraId,
                        TipoNotificacao tipo,
                        String mensagem) {
                DadoObraResposta obra = (obraId != null) ? obraServico.buscarPorId(obraId) : null;
                Notificacoes notificacao = notificacoesRepositorio
                                .save(new Notificacoes(usuarioId, obraId, tipo, mensagem.trim()));
                return DadosNotificacaoResposta.resposta(notificacao, obra);
        }

        @Transactional(readOnly = true)
        public List<DadosNotificacaoResposta> listarMinhasNotificacoes(UUID usuarioId, Boolean apenasNaoLido) {
                List<Notificacoes> notificacoes = Boolean.TRUE.equals(apenasNaoLido)
                                ? notificacoesRepositorio.findByUsuarioIdAndLidaFalseOrderByCriadoEmDesc(usuarioId)
                                : notificacoesRepositorio.findByUsuarioIdOrderByCriadoEmDesc(usuarioId);

                Set<UUID> obrasIds = notificacoes.stream()
                                .map(Notificacoes::getObraId)
                                .filter(Objects::nonNull)
                                .collect(Collectors.toSet());

                Map<UUID, DadoObraResposta> mapaObras = obrasIds.isEmpty()
                                ? Map.of()
                                : obraServico.buscarMapaPorIds(obrasIds);

                return notificacoes.stream()
                                .map(n -> DadosNotificacaoResposta.resposta(n, mapaObras.get(n.getObraId())))
                                .toList();
        }

        @Transactional
        public DadosNotificacaoResposta marcarComoLida(UUID usuarioId, UUID notificacaoId) {
                Notificacoes notificacoes = notificacoesRepositorio.findById(notificacaoId)
                                .orElseThrow(() -> new RecursoNaoEncontradoExcecao("Notificação não encontrada."));

                if (!notificacoes.getUsuarioId().equals(usuarioId)) {
                        throw new RecursoNaoEncontradoExcecao("Notificação não encontrada.");
                }

                notificacoes.marcarComoLida();
                DadoObraResposta obra = (notificacoes.getObraId() != null)
                                ? obraServico.buscarPorId(notificacoes.getObraId())
                                : null;
                return DadosNotificacaoResposta.resposta(notificacoes, obra);
        }

        @Transactional
        public void marcarTodasComoLida(UUID usuarioId) {
                notificacoesRepositorio.findByUsuarioIdAndLidaFalseOrderByCriadoEmDesc(usuarioId)
                                .forEach(Notificacoes::marcarComoLida);
        }

        @Transactional(readOnly = true)
        public long contarNaoLidas(UUID usuarioId) {
                return notificacoesRepositorio.countByUsuarioIdAndLidaFalse(usuarioId);
        }

}