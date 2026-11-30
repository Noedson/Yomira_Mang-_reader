package com.yomira.biblioteca;

import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.yomira.catalogo.ObraServico;
import com.yomira.compartilhado.tratamentoDeExcecao.RecursoNaoEncontradoExcecao;

@Service
public class BibliotecaServico {

    private final ItemBibliotecaRepositorio itemBibliotecaRepositorio;
    private final ObraServico obraServico;

    public BibliotecaServico(ItemBibliotecaRepositorio itemBibliotecaRepositorio, ObraServico obraServico) {
        this.itemBibliotecaRepositorio = itemBibliotecaRepositorio;
        this.obraServico = obraServico;
    }

    @Transactional
    public DadosItemBibliotecaResposta salvarOuAtualizar(
            UUID usuarioId,
            UUID obraId,
            DadosAtualizacaoBiblioteca dados) {
        if (!obraServico.existeObraPorId(obraId)) {
            throw new RecursoNaoEncontradoExcecao("Obra não encontrada");
        }

        ItemBiblioteca item = itemBibliotecaRepositorio.findByUsuarioIdAndObraId(usuarioId, obraId)
                .map(existente -> {
                    existente.atualizar(dados.status(), dados.favorito());
                    return existente;
                })
                .orElseGet(() -> itemBibliotecaRepositorio.save(
                        new ItemBiblioteca(usuarioId, obraId, dados.status(), dados.favorito())));

        return DadosItemBibliotecaResposta.resposta(item);
    }

    @Transactional(readOnly = true)
    public List<DadosItemBibliotecaResposta> listarMinhaBiblioteca(
            UUID usuarioId,
            StatusBiblioteca status,
            Boolean apenasFavorito) {
        List<ItemBiblioteca> itens;

        if (Boolean.TRUE.equals(apenasFavorito) && status != null) {

            itens = itemBibliotecaRepositorio.findByUsuarioIdAndStatusAndFavoritoTrueOrderByAtualizadoEmDesc(usuarioId,
                    status);

        } else if (Boolean.TRUE.equals(apenasFavorito)) {
            itens = itemBibliotecaRepositorio.findByUsuarioIdAndFavoritoTrueOrderByAtualizadoEmDesc(usuarioId);
        } else if (status != null) {
            itens = itemBibliotecaRepositorio.findByUsuarioIdAndStatusOrderByAtualizadoEmDesc(usuarioId, status);
        } else {
            itens = itemBibliotecaRepositorio.findByUsuarioIdOrderByAtualizadoEmDesc(usuarioId);
        }

        return itens.stream()
                .map(DadosItemBibliotecaResposta::resposta)
                .toList();
    }

    @Transactional
    public void removerDaBiblioteca(UUID usuarioId, UUID obraId) {
        ItemBiblioteca item = itemBibliotecaRepositorio.findByUsuarioIdAndObraId(usuarioId, obraId)
                .orElseThrow(() -> new RecursoNaoEncontradoExcecao("Esta Obra não esta na sua biblioteca"));

        itemBibliotecaRepositorio.delete(item);
    }

    @Transactional
    public List<UUID> listarUsuarioQueAcompanhaObra(UUID obraId) {
        return itemBibliotecaRepositorio.findByObraIdAndStatusNot(obraId, StatusBiblioteca.ABANDONADO)
                .stream()
                .map(ItemBiblioteca::getUsuarioId)
                .toList();
    }

}
