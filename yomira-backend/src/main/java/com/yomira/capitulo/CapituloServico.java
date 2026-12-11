package com.yomira.capitulo;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.Semaphore;

import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import com.yomira.administracao.AdministracaoServico;
import com.yomira.administracao.TipoAcaoAuditoria;
import com.yomira.catalogo.ObraServico;
import com.yomira.compartilhado.EventoObraExcluida;
import com.yomira.compartilhado.armazenamento.ArmazenamentoObjeto;
import com.yomira.compartilhado.tratamentoDeExcecao.RecursoNaoEncontradoExcecao;
import com.yomira.compartilhado.tratamentoDeExcecao.RegraDeNegocioExcecao;
import com.yomira.identidade.Usuario;
import com.yomira.notificacoes.DadosNotificacaoLoteCapitulos;
import com.yomira.notificacoes.NotificacoesServico;

@Service
public class CapituloServico {

    private static final int MAXIMO_PAGINAS_POR_CAPITULO = 1000;
    private static final int CONCORRENCIA_UPLOAD_PAGINAS = 10;
    private static final long TAMANHO_MAXIMO_PAGINAS_BYTES = 5L * 1024 * 1024; // 5MB
    private static final String PREFIXO_CAMINHO_CAPITULOS = "/capitulos/";
    private final CapituloRepositorio capituloRepositorio;
    private final ObraServico obraServico;
    private final NotificacoesServico notificacoesServico;
    private final ArmazenamentoObjeto armazenamentoObjeto;
    private final AdministracaoServico administracaoServico;

    public CapituloServico(CapituloRepositorio capituloRepositorio, ObraServico obraServico,
            NotificacoesServico notificacoesServico, ArmazenamentoObjeto armazenamentoObjeto,
            AdministracaoServico administracaoServico) {
        this.capituloRepositorio = capituloRepositorio;
        this.obraServico = obraServico;
        this.notificacoesServico = notificacoesServico;
        this.armazenamentoObjeto = armazenamentoObjeto;
        this.administracaoServico = administracaoServico;

    }

    @Transactional
    public DadosCapituloResposta cadastrar(UUID obraId, DadosCadastroCapitulo dados) {
        if (!obraServico.existeObraPorId(obraId)) {
            throw new RecursoNaoEncontradoExcecao("Obra não encontrada no catalogo");
        }

        String tituloLimpo = (dados.titulo() == null || dados.titulo().isBlank()) ? null : dados.titulo().trim();

        Optional<Capitulo> existenteOpt = capituloRepositorio.findByObraIdAndNumero(obraId, dados.numero());
        if (existenteOpt.isPresent()) {
            Capitulo existente = existenteOpt.get();
            if (!existente.getPaginas().isEmpty()) {
                throw new RegraDeNegocioExcecao("já existe um capitulo cadastrado com esse número para esta obra");
            }
            if (tituloLimpo != null) {
                existente.atualizarTitulo(tituloLimpo);
            }
            return DadosCapituloResposta.resposta(existente);
        }

        Capitulo novoCapitulo = new Capitulo(obraId, dados.numero(), tituloLimpo, List.of());

        Capitulo capituloSalvo = capituloRepositorio.save(novoCapitulo);

        return DadosCapituloResposta.resposta(capituloSalvo);
    }

    @Transactional
    public DadosCapituloResposta enviarPaginas(UUID capituloId, List<MultipartFile> arquivosPatinas) {
        return enviarPaginas(capituloId, arquivosPatinas, true);
    }

    @Transactional
    public DadosCapituloResposta enviarPaginas(UUID capituloId, List<MultipartFile> arquivosPaginas,
            boolean notificaSeguidores) {
        Capitulo capitulo = capituloRepositorio.findById(capituloId)
                .orElseThrow(() -> new RecursoNaoEncontradoExcecao("Capitulo não Encontrado"));

        if (!capitulo.getPaginas().isEmpty()) {
            throw new RegraDeNegocioExcecao(
                    "Este capítulo já possui páginas publicadas e não pode ser sobrescrito.");
        }

        if (arquivosPaginas == null || arquivosPaginas.isEmpty()) {
            throw new RegraDeNegocioExcecao("É necessário enviar pelo menos um arquivo de pagina");
        }

        if (arquivosPaginas.size() > MAXIMO_PAGINAS_POR_CAPITULO) {
            throw new RegraDeNegocioExcecao("Um campitulo não pode exceder 200 paginas");
        }

        List<PaginaCapitulo> processarPaginas = enviarLotePaginasParalelo(capituloId, arquivosPaginas);

        capitulo.definirPaginas(processarPaginas);
        if (notificaSeguidores) {

            notificacoesServico.notificarNovoCapitulo(
                    capitulo.getObraId(),
                    capitulo.getId(),
                    capitulo.getNumero(),
                    capitulo.getTitulo());
        }
        return DadosCapituloResposta.resposta(capitulo);
    }

    @Transactional
    public void notificarLotePublicacao(UUID obraId, DadosNotificacaoLoteCapitulos dados) {
        if (!obraServico.existeObraPorId(obraId)) {
            throw new RecursoNaoEncontradoExcecao("Obra não encontrada no catálogo");
        }

        UUID capituloInicialId = dados.capituloInicialId() != null
                ? dados.capituloInicialId()
                : capituloRepositorio.findByObraIdAndNumero(obraId, dados.numeroInicial())
                        .map(Capitulo::getId)
                        .orElse(null);

        notificacoesServico.notificarNovosCapitulosEmMassa(
                obraId,
                capituloInicialId,
                dados.quantidade(),
                dados.numeroInicial(),
                dados.numeroFinal());
    }

    @Transactional
    public DadosCapituloResposta substituirPaginaIndividualModeracao(
            Usuario responsavel,
            UUID capituloId,
            int ordem,
            MultipartFile novoArquivo,
            String motivo) {
        Capitulo capitulo = capituloRepositorio.findById(capituloId)
                .orElseThrow(() -> new RecursoNaoEncontradoExcecao("Capítulo não encontrado."));

        boolean ordemExiste = capitulo.getPaginas().stream().anyMatch(p -> p.getOrdem() == ordem);
        if (!ordemExiste) {
            throw new RecursoNaoEncontradoExcecao(
                    "A página " + ordem + " não existe neste capítulo.");
        }

        // 1. Valida autoridade/motivo e grava na trilha forense ANTES de mutar o
        // armazenamento
        String numeroFormatado = capitulo.getNumero().stripTrailingZeros().toPlainString();
        administracaoServico.registrarAuditoriaConteudoModerado(
                responsavel,
                TipoAcaoAuditoria.SUBSTITUICAO_PAGINAS_CAPITULO,
                "Substituição da página #" + ordem + " do cap. " + numeroFormatado + " (ID " + capitulo.getId() + ")",
                motivo);

        // 2. Valida Magic Bytes e sobe a nova imagem para o MinIO/S3
        String novaUrlRelativa = validarEGerarUrlPagina(capitulo.getId(), ordem, novoArquivo);
        String urlAntiga = capitulo.substituirPaginaNaOrdem(ordem, novaUrlRelativa);

        // 3. Remove o objeto órfão antigo do bucket privado
        armazenamentoObjeto.removerPaginaCapitulo(urlAntiga);

        return DadosCapituloResposta.resposta(capitulo);
    }

    @Transactional
    public DadosCapituloResposta removerPaginaModeracao(
            Usuario responsavel,
            UUID capituloId,
            int ordem,
            String motivo) {
        return removerPaginasModeracao(responsavel, capituloId, java.util.Set.of(ordem), motivo);
    }

    @Transactional
    public DadosCapituloResposta removerPaginasModeracao(
            Usuario responsavel,
            UUID capituloId,
            java.util.Set<Integer> ordens,
            String motivo) {
        Capitulo capitulo = capituloRepositorio.findById(capituloId)
                .orElseThrow(() -> new RecursoNaoEncontradoExcecao("Capítulo não encontrado."));

        if (ordens == null || ordens.isEmpty()) {
            throw new RegraDeNegocioExcecao("Selecione pelo menos uma página para remover.");
        }

        java.util.Set<Integer> ordensOrdenadas = new java.util.TreeSet<>(ordens);
        java.util.Set<Integer> existentes = capitulo.getPaginas().stream()
                .map(PaginaCapitulo::getOrdem)
                .collect(java.util.stream.Collectors.toSet());

        for (Integer ordem : ordensOrdenadas) {
            if (!existentes.contains(ordem)) {
                throw new RecursoNaoEncontradoExcecao("A página " + ordem + " não existe neste capítulo.");
            }
        }

        if (capitulo.getPaginas().size() - ordensOrdenadas.size() < 1) {
            throw new RegraDeNegocioExcecao(
                    "Um capítulo não pode ficar sem páginas. Mantenha pelo menos 1 página ou substitua o capítulo.");
        }

        String numeroFormatado = capitulo.getNumero().stripTrailingZeros().toPlainString();
        administracaoServico.registrarAuditoriaConteudoModerado(
                responsavel,
                TipoAcaoAuditoria.SUBSTITUICAO_PAGINAS_CAPITULO,
                "Remoção de " + ordensOrdenadas.size() + " página(s) " + ordensOrdenadas
                        + " do cap. " + numeroFormatado + " (ID " + capitulo.getId() + ")",
                motivo);

        List<String> urlsRemovidas = capitulo.removerPaginasNasOrdens(ordensOrdenadas);
        for (String urlRemovida : urlsRemovidas) {
            armazenamentoObjeto.removerPaginaCapitulo(urlRemovida);
        }

        return DadosCapituloResposta.resposta(capitulo);
    }

    @Transactional
    public DadosCapituloResposta adicionarPaginasModeracao(
            Usuario responsavel,
            UUID capituloId,
            Integer posicao,
            List<MultipartFile> novosArquivos,
            String motivo) {
        Capitulo capitulo = capituloRepositorio.findById(capituloId)
                .orElseThrow(() -> new RecursoNaoEncontradoExcecao("Capítulo não encontrado."));

        if (novosArquivos == null || novosArquivos.isEmpty()) {
            throw new RegraDeNegocioExcecao("Selecione pelo menos uma imagem para adicionar.");
        }

        int totalAtual = capitulo.getPaginas().size();
        if (totalAtual + novosArquivos.size() > MAXIMO_PAGINAS_POR_CAPITULO) {
            throw new RegraDeNegocioExcecao("Um capítulo não pode exceder 200 páginas.");
        }

        int posicaoEfetiva = (posicao == null) ? totalAtual + 1 : posicao;
        if (posicaoEfetiva < 1 || posicaoEfetiva > totalAtual + 1) {
            throw new RegraDeNegocioExcecao(
                    "Posição inválida. Informe um valor entre 1 e " + (totalAtual + 1) + ".");
        }

        String numeroFormatado = capitulo.getNumero().stripTrailingZeros().toPlainString();
        administracaoServico.registrarAuditoriaConteudoModerado(
                responsavel,
                TipoAcaoAuditoria.SUBSTITUICAO_PAGINAS_CAPITULO,
                "Adição de " + novosArquivos.size() + " página(s) a partir da posição #" + posicaoEfetiva
                        + " do cap. " + numeroFormatado + " (ID " + capitulo.getId() + ")",
                motivo);

        List<String> novasUrls = enviarLotePaginasParalelo(capitulo.getId(), novosArquivos)
                .stream()
                .map(PaginaCapitulo::getUrlImagem)
                .toList();
        capitulo.adicionarPaginasNaPosicao(posicaoEfetiva, novasUrls);

        return DadosCapituloResposta.resposta(capitulo);
    }

    @Transactional
    public DadosCapituloResposta substituirTodasPaginasModeracao(
            Usuario responsavel,
            UUID capituloId,
            List<MultipartFile> novosArquivos,
            String motivo) {
        Capitulo capitulo = capituloRepositorio.findById(capituloId)
                .orElseThrow(() -> new RecursoNaoEncontradoExcecao("Capítulo não encontrado."));

        if (novosArquivos == null || novosArquivos.isEmpty()) {
            throw new RegraDeNegocioExcecao("É necessário enviar pelo menos um arquivo de página.");
        }
        if (novosArquivos.size() > MAXIMO_PAGINAS_POR_CAPITULO) {
            throw new RegraDeNegocioExcecao("Um capítulo não pode exceder 200 páginas.");
        }

        int totalAnterior = capitulo.getPaginas().size();
        String numeroFormatado = capitulo.getNumero().stripTrailingZeros().toPlainString();
        administracaoServico.registrarAuditoriaConteudoModerado(
                responsavel,
                TipoAcaoAuditoria.SUBSTITUICAO_PAGINAS_CAPITULO,
                "Substituição integral de páginas (" + totalAnterior + " -> " + novosArquivos.size()
                        + " págs.) do cap. " + numeroFormatado + " (ID " + capitulo.getId() + ")",
                motivo);

        List<String> urlsAntigas = capitulo.getPaginas().stream()
                .map(PaginaCapitulo::getUrlImagem)
                .toList();

        List<PaginaCapitulo> novasPaginas = enviarLotePaginasParalelo(capitulo.getId(), novosArquivos);

        capitulo.definirPaginas(novasPaginas);

        for (String antiga : urlsAntigas) {
            armazenamentoObjeto.removerPaginaCapitulo(antiga);
        }

        return DadosCapituloResposta.resposta(capitulo);
    }

    public List<String> enviarBlocoPaginas(UUID capituloId, List<MultipartFile> arquivosBloco) {
        if (!capituloRepositorio.existsById(capituloId)) {
            throw new RecursoNaoEncontradoExcecao("Capítulo não encontrado.");
        }
        if (arquivosBloco == null || arquivosBloco.isEmpty()) {
            throw new RegraDeNegocioExcecao("É necessário enviar pelo menos um arquivo de página no bloco.");
        }
        if (arquivosBloco.size() > MAXIMO_PAGINAS_POR_CAPITULO) {
            throw new RegraDeNegocioExcecao("Um capítulo não pode exceder 200 páginas.");
        }

        return enviarLotePaginasParalelo(capituloId, arquivosBloco)
                .stream()
                .map(PaginaCapitulo::getUrlImagem)
                .toList();
    }

    @Transactional
    public DadosCapituloResposta finalizarPaginasEmBloco(
            UUID capituloId,
            List<String> urlsPaginas,
            boolean notificaSeguidores) {
        Capitulo capitulo = capituloRepositorio.findById(capituloId)
                .orElseThrow(() -> new RecursoNaoEncontradoExcecao("Capítulo não encontrado."));

        if (!capitulo.getPaginas().isEmpty()) {
            throw new RegraDeNegocioExcecao(
                    "Este capítulo já possui páginas publicadas e não pode ser sobrescrito.");
        }
        if (urlsPaginas == null || urlsPaginas.isEmpty()) {
            throw new RegraDeNegocioExcecao("É necessário informar pelo menos uma página para finalizar o capítulo.");
        }
        if (urlsPaginas.size() > MAXIMO_PAGINAS_POR_CAPITULO) {
            throw new RegraDeNegocioExcecao("Um capítulo não pode exceder 200 páginas.");
        }

        String prefixoEsperado = PREFIXO_CAMINHO_CAPITULOS + capituloId + "/";
        List<PaginaCapitulo> paginasOrdenadas = new ArrayList<>(urlsPaginas.size());
        for (int i = 0; i < urlsPaginas.size(); i++) {
            String url = urlsPaginas.get(i);
            if (url == null || !url.startsWith(prefixoEsperado) || url.contains("..")) {
                throw new RegraDeNegocioExcecao("Caminho de página inválido para este capítulo.");
            }
            paginasOrdenadas.add(new PaginaCapitulo(i + 1, url));
        }

        capitulo.definirPaginas(paginasOrdenadas);
        if (notificaSeguidores) {
            notificacoesServico.notificarNovoCapitulo(
                    capitulo.getObraId(),
                    capitulo.getId(),
                    capitulo.getNumero(),
                    capitulo.getTitulo());
        }
        return DadosCapituloResposta.resposta(capitulo);
    }

    @Transactional(readOnly = true)
    public List<DadosCapituloResumoResposta> listarPorObra(UUID obraId, boolean incluirDesativadas) {
        if (!obraServico.existeObraVisivelPorId(obraId, incluirDesativadas)) {
            throw new RecursoNaoEncontradoExcecao("Obra não encontrada no catálogo");
        }

        return capituloRepositorio.findByObraIdOrderByNumeroAsc(obraId)
                .stream()
                .map(DadosCapituloResumoResposta::resposta)
                .toList();

    }

    @Transactional(readOnly = true)
    public DadosCapituloResposta buscarPorId(UUID capituloId, boolean incluirDesativadas) {
        Capitulo capitulo = capituloRepositorio.findById(capituloId)
                .orElseThrow(() -> new RecursoNaoEncontradoExcecao("Capitulo não Encontrado"));

        if (!obraServico.existeObraVisivelPorId(capitulo.getObraId(), incluirDesativadas)) {
            throw new RecursoNaoEncontradoExcecao("Capitulo não Encontrado");
        }

        return DadosCapituloResposta.respostaComUrlAssinada(capitulo, armazenamentoObjeto::gerarUrlAssinadaPagina);
    }

    private String validarEGerarUrlPagina(UUID capituloId, int ordem, MultipartFile arquivo) {
        PaginaPreparada preparada = prepararPaginaEmMemoria(capituloId, ordem, arquivo);
        armazenamentoObjeto.salvarPaginaCapitulo(
                preparada.caminhoRelativo(),
                preparada.conteudo(),
                preparada.contentType());
        return preparada.caminhoRelativo();
    }

    private String detectarFormatoPorMagicBytes(int ordem, byte[] cabecalho) {
        if (cabecalho.length < 12) {
            throw new RegraDeNegocioExcecao("Arquivo inválido na página " + ordem + ".");
        }
        // PNG: 89 50 4E 47
        if ((cabecalho[0] & 0xFF) == 0x89 && cabecalho[1] == 0x50 && cabecalho[2] == 0x4E && cabecalho[3] == 0x47) {
            return "png";
        }
        // JPEG: FF D8 FF
        if ((cabecalho[0] & 0xFF) == 0xFF && (cabecalho[1] & 0xFF) == 0xD8 && (cabecalho[2] & 0xFF) == 0xFF) {
            return "jpg";
        }
        // WebP: RIFF....WEBP
        if (cabecalho[0] == 'R' && cabecalho[1] == 'I' && cabecalho[2] == 'F' && cabecalho[3] == 'F'
                && cabecalho[8] == 'W' && cabecalho[9] == 'E' && cabecalho[10] == 'B' && cabecalho[11] == 'P') {
            return "webp";
        }
        throw new RegraDeNegocioExcecao(
                "Formato não permitido na página " + ordem + ". Apenas imagens reais PNG, JPEG ou WebP são aceitas.");
    }

    private List<PaginaCapitulo> enviarLotePaginasParalelo(UUID capituloId, List<MultipartFile> arquivos) {
        // 1. Fail-Fast em memória: valida todas as páginas ANTES de fazer I/O de rede
        // no S3
        List<PaginaPreparada> preparadas = new ArrayList<>(arquivos.size());
        for (int i = 0; i < arquivos.size(); i++) {
            preparadas.add(prepararPaginaEmMemoria(capituloId, i + 1, arquivos.get(i)));
        }

        // 2. Upload paralelo controlado com Virtual Threads do Java 21
        Semaphore limiteSimultaneo = new Semaphore(CONCORRENCIA_UPLOAD_PAGINAS);
        List<String> chavesEnviadas = java.util.Collections.synchronizedList(new ArrayList<>(preparadas.size()));

        try (ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor()) {
            List<Future<?>> tarefas = new ArrayList<>(preparadas.size());
            for (PaginaPreparada pagina : preparadas) {
                tarefas.add(executor.submit(() -> {
                    boolean adquiriu = false;
                    try {
                        limiteSimultaneo.acquire();
                        adquiriu = true;
                        armazenamentoObjeto.salvarPaginaCapitulo(
                                pagina.caminhoRelativo(),
                                pagina.conteudo(),
                                pagina.contentType());
                        chavesEnviadas.add(pagina.caminhoRelativo());
                    } catch (InterruptedException ex) {
                        Thread.currentThread().interrupt();
                        throw new RegraDeNegocioExcecao("Upload interrompido na página " + pagina.ordem() + ".");
                    } finally {
                        if (adquiriu) {
                            limiteSimultaneo.release();
                        }
                    }
                }));
            }

            for (Future<?> tarefa : tarefas) {
                tarefa.get();
            }
        } catch (ExecutionException ex) {
            for (String chave : chavesEnviadas) {
                armazenamentoObjeto.removerPaginaCapitulo(chave);
            }
            if (ex.getCause() instanceof RuntimeException erroDominio) {
                throw erroDominio;
            }
            throw new RegraDeNegocioExcecao("Falha ao enviar páginas para o armazenamento.");
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            for (String chave : chavesEnviadas) {
                armazenamentoObjeto.removerPaginaCapitulo(chave);
            }
            throw new RegraDeNegocioExcecao("Upload de páginas interrompido.");
        }

        return preparadas.stream()
                .map(p -> new PaginaCapitulo(p.ordem(), p.caminhoRelativo()))
                .toList();
    }

    private PaginaPreparada prepararPaginaEmMemoria(UUID capituloId, int ordem, MultipartFile arquivo) {
        if (arquivo == null || arquivo.isEmpty()) {
            throw new RegraDeNegocioExcecao("O arquivo da página " + ordem + " está vazio.");
        }
        if (arquivo.getSize() > TAMANHO_MAXIMO_PAGINAS_BYTES) {
            throw new RegraDeNegocioExcecao("A página " + ordem + " excede o limite de 5 MB.");
        }

        byte[] bytes;
        try {
            bytes = arquivo.getBytes();
        } catch (IOException ex) {
            throw new RegraDeNegocioExcecao("Erro ao ler o arquivo da página " + ordem + ".");
        }

        String extensao = detectarFormatoPorMagicBytes(ordem, bytes);
        String caminhoRelativo = PREFIXO_CAMINHO_CAPITULOS + capituloId + "/pagina-" + ordem + "-" + UUID.randomUUID()
                + "." + extensao;

        String contentType = switch (extensao) {
            case "png" -> "image/png";
            case "jpg" -> "image/jpeg";
            case "webp" -> "image/webp";
            default -> "application/octet-stream";
        };

        return new PaginaPreparada(ordem, caminhoRelativo, bytes, contentType);
    }

    private record PaginaPreparada(int ordem, String caminhoRelativo, byte[] conteudo, String contentType) {
    }

    @EventListener
    public void aoExcluirObra(EventoObraExcluida evento) {
        List<String> chavesPaginas = capituloRepositorio.findByObraIdOrderByNumeroAsc(evento.obraId())
                .stream().flatMap(cap -> cap.getPaginas().stream())
                .map(PaginaCapitulo::getUrlImagem)
                .toList();

        Runnable limparMidias = () -> {
            armazenamentoObjeto.removerCapaPorUrl(evento.urlCapa());
            chavesPaginas.forEach(armazenamentoObjeto::removerPaginaCapitulo);
        };

        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(
                    new TransactionSynchronization() {
                        @Override
                        public void afterCommit() {
                            limparMidias.run();
                        }
                    });
        } else {
            limparMidias.run();
        }

    }

}
