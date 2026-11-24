package com.yomira.identidade;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * DTO de entrada para Cadastro de um novo Usuario (leitor)
 * DadosCadastroUsuario
 */

public record DadosCadastroUsuario(
        @NotBlank(message = "O Nick é obrigatório") @Size(min = 3, max = 50, message = "O Nick dever ter entre 3 e 50 caracteres") String nomeExibicao,
        @NotBlank(message = "O email é Obrigatório") @Email(message = "O formato do Email é invalido") @Size(max = 255, message = "O email não pode passar de 255 caracteres") String email,
        @NotBlank(message = "A senha é a parte mais importante, portanto é obrigatória") @Size(min = 8, max = 72, message = "A senha deve ter entre 8 a 72 caracteres") String senha) {
    /**
     * Mascara a senha para ecitar vazamento acidental em logs do servidor
     */
    @Override
    public String toString() {
        return "DadosCadastroUsuario[nomeExibicao = ]" + nomeExibicao + " email = " + email + "senha = [PROTEGIDO]";
    }

}
