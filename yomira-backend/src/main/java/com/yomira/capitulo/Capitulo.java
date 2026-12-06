package com.yomira.capitulo;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

import com.yomira.compartilhado.EntidadeBase;

import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;

@Entity
@Table(name = "capitulos")
public class Capitulo extends EntidadeBase {

    @Column(name = "obra_id", nullable = false, updatable = false)
    private UUID obraId;

    @Column(name = "numero", nullable = false, precision = 6, scale = 2)
    private BigDecimal numero;

    @Column(name = "titulo", length = 150)
    private String titulo;

    @ElementCollection
    @CollectionTable(name = "paginas_capitulo", joinColumns = @JoinColumn(name = "capitulo_id"))

    @OrderBy("ordem ASC")
    private List<PaginaCapitulo> paginas = new ArrayList<>();

    protected Capitulo() {
    }

    public Capitulo(UUID obraId, BigDecimal numero, String titulo, List<PaginaCapitulo> paginas) {
        this.obraId = obraId;
        this.numero = numero;
        this.titulo = titulo;
        definirPaginas(paginas);
    }

    public void definirPaginas(List<PaginaCapitulo> novasPaginas) {
        this.paginas.clear();
        if (novasPaginas != null) {
            this.paginas.addAll(novasPaginas);
        }
    }

    public void atualizarTitulo(String novoTitulo) {
        this.titulo = novoTitulo;
    }

    public String substituirPaginaNaOrdem(int ordem, String novaUrlImagem) {
        for (int i = 0; i < this.paginas.size(); i++) {
            PaginaCapitulo atual = this.paginas.get(i);

            if (atual.getOrdem() == ordem) {
                String urlAntiga = atual.getUrlImagem();
                this.paginas.set(i, new PaginaCapitulo(ordem, novaUrlImagem));
                return urlAntiga;
            }
        }
        return null;
    }

    public String removerPaginaNaOrdem(int ordem) {
        List<String> removidas = removerPaginasNasOrdens(java.util.Set.of(ordem));
        return removidas.isEmpty() ? null : removidas.get(0);
    }

    public List<String> removerPaginasNasOrdens(java.util.Set<Integer> ordensParaRemover) {
        List<String> urlsRemovidas = new ArrayList<>();
        List<PaginaCapitulo> restantes = new ArrayList<>();

        for (PaginaCapitulo pagina : this.paginas) {
            if (ordensParaRemover.contains(pagina.getOrdem())) {
                urlsRemovidas.add(pagina.getUrlImagem());
            } else {
                restantes.add(pagina);
            }
        }

        if (urlsRemovidas.isEmpty()) {
            return urlsRemovidas;
        }

        List<PaginaCapitulo> renumeradas = new ArrayList<>(restantes.size());
        for (int i = 0; i < restantes.size(); i++) {
            renumeradas.add(new PaginaCapitulo(i + 1, restantes.get(i).getUrlImagem()));
        }

        definirPaginas(renumeradas);
        return urlsRemovidas;
    }

    public int adicionarPaginaNaPosicao(int posicao, String novaUrlImagem) {
        return adicionarPaginasNaPosicao(posicao, List.of(novaUrlImagem));
    }

    public int adicionarPaginasNaPosicao(int posicao, List<String> novasUrlsImagem) {
        List<String> urls = new ArrayList<>(this.paginas.size() + novasUrlsImagem.size());
        for (PaginaCapitulo pagina : this.paginas) {
            urls.add(pagina.getUrlImagem());
        }

        int indice = Math.max(0, Math.min(posicao - 1, urls.size()));
        urls.addAll(indice, novasUrlsImagem);

        List<PaginaCapitulo> renumeradas = new ArrayList<>(urls.size());
        for (int i = 0; i < urls.size(); i++) {
            renumeradas.add(new PaginaCapitulo(i + 1, urls.get(i)));
        }
        definirPaginas(renumeradas);
        return indice + 1;
    }

    public UUID getObraId() {
        return obraId;
    }

    public BigDecimal getNumero() {
        return numero;
    }

    public String getTitulo() {
        return titulo;
    }

    public List<PaginaCapitulo> getPaginas() {
        return Collections.unmodifiableList(paginas);
    }

}
