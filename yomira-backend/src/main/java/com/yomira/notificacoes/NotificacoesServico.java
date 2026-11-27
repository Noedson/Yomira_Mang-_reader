package com.yomira.notificacoes;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.yomira.biblioteca.BibliotecaServico;

@Service
public class NotificacoesServico {

    private final NotificacoesRepositorio notificacoesRepositorio;
    private final BibliotecaServico bibliotecaServico;

    public NotificacoesServico(NotificacoesRepositorio notificacoesRepositorio, BibliotecaServico bibliotecaServico) {
        this.notificacoesRepositorio = notificacoesRepositorio;
        this.bibliotecaServico = bibliotecaServico;
    }

    @Transactional
    public void notificarNovoCapitulo(UUID obraId, BigDecimal numeroCapitulo, String tituloCapitulo) {
        List<UUID> seguidores = bibliotecaServico.listarUsuarioQueAcompanhaObra(obraId);
        if (seguidores.isEmpty()) {
            return;
        }

    }

}
