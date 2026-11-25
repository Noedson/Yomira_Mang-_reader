package com.yomira.identidade;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record DadosLoginUsuario(
        @NotBlank(message = "O email é obrigatório") @Email(message = "O formato do email é invalido") String email,

        @NotBlank(message = "A senha é obrigatória") @Size(max = 72, message = "A senha não pode passar de 72 caracteres") String senha) {
    @Override
    public String toString() {
        return "DadosLoginUsuario[email" + email + ", senha = [PROTEGIDO]";
    }
}
