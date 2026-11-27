package com.yomira.comentarios;

import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.HtmlUtils;

import com.yomira.catalogo.ObraServico;
import com.yomira.compartilhado.tratamentoDeExcecao.RecursoNaoEncontradoExcecao;
import com.yomira.compartilhado.tratamentoDeExcecao.RegraDeNegocioExcecao;
import com.yomira.identidade.PapelUsuario;

@Service
public class ComentarioServico {

    private final ComentarioRepositorio comentarioRepositorio;
    private final ObraServico obraServico;

    public ComentarioServico(ComentarioRepositorio comentarioRepositorio, ObraServico obraServico) {
        this.comentarioRepositorio = comentarioRepositorio;
        this.obraServico = obraServico;
    }

    @Transactional
    public DadosComentarioResposta publicar(UUID usuarioId, UUID obraId, DadosCadastroComentario dados) {
        if (!obraServico.existeObraPorId(obraId)) {
            throw new RecursoNaoEncontradoExcecao("Obra não encontrada");
        }

        if (dados.texto() == null || dados.texto().isBlank()) {
            throw new RegraDeNegocioExcecao("O texto é obrigatório.");
        }

        String textoSanitizado = sanitizarContraXss(dados.texto());

        Comentario novComentario = new Comentario(
                usuarioId,
                obraId,
                textoSanitizado,
                dados.nota());

        Comentario comentarioSalve = comentarioRepositorio.save(novComentario);
        return DadosComentarioResposta.respostaPublica(comentarioSalve);
    }

    @Transactional
    public DadosComentarioResposta editar(UUID usuarioId, UUID comentarioId, DadosCadastroComentario dados) {
        boolean temNovoTexto = dados.texto() != null && !dados.texto().isBlank();
        boolean temNovaNota = dados.nota() != null;
        Comentario comentario = comentarioRepositorio.findById(comentarioId)
                .orElseThrow(() -> new RecursoNaoEncontradoExcecao("Comentário Não encontrado"));

        if (comentario.isDeletado()) {
            throw new RegraDeNegocioExcecao("Não é possivel editar um comentario que já foi removido");
        }

        if (!comentario.getUsuarioId().equals(usuarioId)) {
            throw new RegraDeNegocioExcecao("Você não tem permissão para editar o comentário de outro usuário");
        }

        if (!temNovoTexto && !temNovaNota) {
            throw new RegraDeNegocioExcecao("Informe um novo texto ou uma nova nota");
        }

        String textoFinal = temNovoTexto ? sanitizarContraXss(dados.texto()) : comentario.getTexto();
        Integer notaFinal = temNovaNota ? dados.nota() : comentario.getNota();

        comentario.editar(textoFinal, notaFinal);

        return DadosComentarioResposta.respostaPublica(comentario);
    }

    @Transactional
    public void deletar(UUID usuarioId, PapelUsuario papelUsuario, UUID comentarioId) {
        Comentario comentario = comentarioRepositorio.findById(comentarioId)
                .orElseThrow(() -> new RecursoNaoEncontradoExcecao("Comentário não Encontrado"));
        boolean ehAutor = comentario.getUsuarioId().equals(usuarioId);
        boolean ehModeracao = papelUsuario == PapelUsuario.MODERADOR || papelUsuario == PapelUsuario.ADMINISTRADOR;

        if (!ehAutor && !ehModeracao) {
            throw new RegraDeNegocioExcecao("Você não tem permissão para remover comentário de outro usuario");
        }

        comentario.marcarComoDeletado();
    }

    @Transactional(readOnly = true)
    public Page<DadosComentarioResposta> listarPorObra(
            UUID obraId,
            PapelUsuario papelUsuario,
            Pageable paginacao) {
        if (!obraServico.existeObraPorId(obraId)) {
            throw new RecursoNaoEncontradoExcecao("Obra não encontrada no catalogo");
        }

        boolean ehModeracao = papelUsuario == PapelUsuario.MODERADOR
                || papelUsuario == PapelUsuario.ADMINISTRADOR;

        if (ehModeracao) {
            return comentarioRepositorio.findByObraIdOrderByCriadoEmDesc(obraId, paginacao)
                    .map(DadosComentarioResposta::respostaAuditoriaModeracao);
        }

        return comentarioRepositorio.findByObraIdAndDeletadoFalseOrderByCriadoEmDesc(obraId, paginacao)
                .map(DadosComentarioResposta::respostaPublica);
    }

    private String sanitizarContraXss(String textoBruto) {
        return HtmlUtils.htmlEscape(textoBruto.trim());
    }

}
