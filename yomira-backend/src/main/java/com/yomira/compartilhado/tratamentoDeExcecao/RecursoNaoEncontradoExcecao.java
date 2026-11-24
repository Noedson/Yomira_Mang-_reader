package com.yomira.compartilhado.tratamentoDeExcecao;

public class RecursoNaoEncontradoExcecao extends RuntimeException {

    public RecursoNaoEncontradoExcecao(String mensagem) {
        super(mensagem);
    }

}
