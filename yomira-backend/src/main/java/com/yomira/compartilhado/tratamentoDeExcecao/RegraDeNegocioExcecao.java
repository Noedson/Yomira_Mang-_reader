package com.yomira.compartilhado.tratamentoDeExcecao;

public class RegraDeNegocioExcecao extends RuntimeException {

    public RegraDeNegocioExcecao(String mensagem) {
        super(mensagem);
    }

}
