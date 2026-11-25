package com.yomira.identidade;

import java.util.Locale;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.yomira.compartilhado.tratamentoDeExcecao.CredenciaisInvalidasExcecao;
import com.yomira.compartilhado.tratamentoDeExcecao.RegraDeNegocioExcecao;

@Service
public class UsuarioServico {
    private static final String HAS_FICTICIO_TIME_ATTACK = "$2a$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW";

    private final UsuarioRepositorio usuarioRepositorio;
    private final PasswordEncoder passwordEncoder;

    private final TokenJwtServico tokenJwtServico;

    public UsuarioServico(UsuarioRepositorio usuarioRepositorio, PasswordEncoder passwordEncoder,
            TokenJwtServico tokenJwtServico) {
        this.usuarioRepositorio = usuarioRepositorio;
        this.passwordEncoder = passwordEncoder;
        this.tokenJwtServico = tokenJwtServico;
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

    @Transactional(readOnly = true)
    public DadosTokenResposta autenticar(DadosLoginUsuario dados) {

        String emailNormalizado = dados.email().trim().toLowerCase(Locale.ROOT);

        Usuario usuario = usuarioRepositorio.findByEmailIgnoreCase(emailNormalizado)
                .orElseGet(() -> {
                    passwordEncoder.matches(dados.senha(), HAS_FICTICIO_TIME_ATTACK);
                    throw new CredenciaisInvalidasExcecao("Credenciais Invalidas");
                });

        if (!usuario.isAtivo() || !passwordEncoder.matches(dados.senha(), usuario.getSenhaHash())) {
            throw new CredenciaisInvalidasExcecao("Credenciais Invalidas");
        }

        String token = tokenJwtServico.gerarToken(usuario);
        return DadosTokenResposta.bearer(token, tokenJwtServico.getExpiracaoSegundos(), usuario);

    }

}
