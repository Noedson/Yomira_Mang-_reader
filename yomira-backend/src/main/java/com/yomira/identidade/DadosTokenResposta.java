package com.yomira.identidade;

public record DadosTokenResposta(
        String accessToken,
        String tokenType,
        long expiresIn,
        DadosUsuarioResposta usuario) {
    public static DadosTokenResposta bearer(String token, long expiracaoSegundos, Usuario usuario) {
        return new DadosTokenResposta(
                token,
                "Bearer",
                expiracaoSegundos,
                DadosUsuarioResposta.resposta(usuario));
    }
}
