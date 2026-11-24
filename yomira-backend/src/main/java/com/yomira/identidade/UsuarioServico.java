package com.yomira.identidade;

import java.util.Locale;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.yomira.compartilhado.tratamentoDeExcecao.RegraDeNegocioExcecao;

@Service
public class UsuarioServico {

    private final UsuarioRepositorio usuarioRepositorio;
    private final PasswordEncoder passwordEncoder;

    public UsuarioServico(UsuarioRepositorio usuarioRepositorio, PasswordEncoder passwordEncoder) {
        this.usuarioRepositorio = usuarioRepositorio;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public DadosUsuarioResposta cadastrar(DadosCadastroUsuario dados) {
        String emailNormalizado = dados.email().trim().toLowerCase(Locale.ROOT);
        String nomeNormalizado = dados.nomeExibicao().trim();

        if (usuarioRepositorio.existsByEmailIgnoreCase(emailNormalizado)) {
            throw new RegraDeNegocioExcecao(
                    "Esse email já existe, cadastre um novo ou entre em contato com a Administração");
        }

        String senhaComHash = passwordEncoder.encode(dados.senha());

        Usuario novoUsuario = new Usuario(
                nomeNormalizado,
                emailNormalizado,
                senhaComHash,
                PapelUsuario.LEITOR);

        Usuario usuarioSalvo = usuarioRepositorio.save(novoUsuario);
        return DadosUsuarioResposta.resposta(usuarioSalvo);
    }

}
