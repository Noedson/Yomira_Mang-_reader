package com.yomira.compartilhado.tratamentoDeExcecao;

public class CredenciaisInvalidasExcecao extends RuntimeException {

    public CredenciaisInvalidasExcecao(String mensagem) {
        super(mensagem);
    }

}
