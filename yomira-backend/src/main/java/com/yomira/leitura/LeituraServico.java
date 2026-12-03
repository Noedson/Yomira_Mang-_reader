package com.yomira.leitura;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.yomira.capitulo.Capitulo;
import com.yomira.capitulo.CapituloServico;
import com.yomira.capitulo.DadosCapituloResposta;
import com.yomira.compartilhado.tratamentoDeExcecao.RecursoNaoEncontradoExcecao;
import com.yomira.compartilhado.tratamentoDeExcecao.RegraDeNegocioExcecao;

@Service
public class LeituraServico {

    private final ProgressoLeituroRepositorio progressoLeituraRepositorio;
    private final CapituloServico capituloServico;

    public LeituraServico(ProgressoLeituroRepositorio progressoLeituraRepositorio, CapituloServico capituloServico) {
        this.progressoLeituraRepositorio = progressoLeituraRepositorio;
        this.capituloServico = capituloServico;
    }

    @Transactional
    public DadosProgressoResposta registrarProgresso(UUID usuarioId, DadosRegistroProgresso dados) {
        DadosCapituloResposta capitulo = capituloServico.buscarPorId(dados.capituloId(), false);
        int totalPaginas = capitulo.paginas().size();

        if (totalPaginas == 0) {
            throw new RegraDeNegocioExcecao("Não é possivel registrar o progresso de leitor em um capitulo vazio");
        }

        if (dados.paginaAtual() > totalPaginas) {
            throw new RegraDeNegocioExcecao("A pagina Informada (" + dados.paginaAtual()
                    + ") ultrapassa o total de páginas do capítulo (" + totalPaginas + ").");
        }

        boolean concluido = (dados.paginaAtual() == totalPaginas);
        UUID obraId = capitulo.obraId();

        ProgressoLeitura progresso = progressoLeituraRepositorio.findByUsuarioIdAndObraId(usuarioId, obraId)
                .map(existente -> {
                    existente.atualizarProgresso(capitulo.id(), dados.paginaAtual(), concluido);
                    return existente;
                })
                .orElseGet(() -> progressoLeituraRepositorio.save(
                        new ProgressoLeitura(usuarioId, obraId, capitulo.id(), dados.paginaAtual(), concluido)));
        return DadosProgressoResposta.reposta(progresso);
    }

    @Transactional(readOnly = true)
    public List<DadosProgressoResposta> listarMeuHistorico(UUID usuarioId) {
        return progressoLeituraRepositorio.findByUsuarioIdOrderByAtualizadoEmDesc(usuarioId)
                .stream()
                .map(DadosProgressoResposta::reposta)
                .toList();
    }

    @Transactional(readOnly = true)
    public DadosProgressoResposta buscarMeuProgressoNaObra(UUID usuarioId, UUID obraId) {
        ProgressoLeitura progresso = progressoLeituraRepositorio.findByUsuarioIdAndObraId(usuarioId, obraId)
                .orElseThrow(
                        () -> new RecursoNaoEncontradoExcecao("Nenhum Progresso de leitura registrado para essa obra"));
        return DadosProgressoResposta.reposta(progresso);
    }

}
