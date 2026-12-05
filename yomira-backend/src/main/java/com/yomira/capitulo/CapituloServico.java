package com.yomira.capitulo;

import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import com.yomira.administracao.AdministracaoServico;
import com.yomira.administracao.TipoAcaoAuditoria;
import com.yomira.catalogo.ObraServico;
import com.yomira.compartilhado.armazenamento.ArmazenamentoObjeto;
import com.yomira.compartilhado.tratamentoDeExcecao.RecursoNaoEncontradoExcecao;
import com.yomira.compartilhado.tratamentoDeExcecao.RegraDeNegocioExcecao;
import com.yomira.identidade.Usuario;
import com.yomira.notificacoes.DadosNotificacaoLoteCapitulos;
import com.yomira.notificacoes.NotificacoesServico;

@Service
public class CapituloServico {

    private static final int MAXIMO_PAGINAS_POR_CAPITULO = 200;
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

        List<PaginaCapitulo> processarPaginas = new ArrayList<>(arquivosPaginas.size());

        for (int i = 0; i < arquivosPaginas.size(); i++) {
            int ordem = i + 1;
            String urlGerada = validarEGerarUrlPagina(capitulo.getId(), ordem, arquivosPaginas.get(i));
            processarPaginas.add(new PaginaCapitulo(ordem, urlGerada));
        }

        capitulo.definirPaginas(processarPaginas);
        if (notificaSeguidores) {

            notificacoesServico.notificarNovoCapitulo(
                    capitulo.getObraId(),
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

        notificacoesServico.notificarNovosCapitulosEmMassa(
                obraId,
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

        List<PaginaCapitulo> novasPaginas = new ArrayList<>(novosArquivos.size());
        for (int i = 0; i < novosArquivos.size(); i++) {
            int ordem = i + 1;
            String urlGerada = validarEGerarUrlPagina(capitulo.getId(), ordem, novosArquivos.get(i));
            novasPaginas.add(new PaginaCapitulo(ordem, urlGerada));
        }

        capitulo.definirPaginas(novasPaginas);

        for (String antiga : urlsAntigas) {
            armazenamentoObjeto.removerPaginaCapitulo(antiga);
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
        if (arquivo == null || arquivo.isEmpty()) {
            throw new RegraDeNegocioExcecao("O arquivo da página " + ordem + " está vazio.");
        }
        if (arquivo.getSize() > TAMANHO_MAXIMO_PAGINAS_BYTES) {
            throw new RegraDeNegocioExcecao("A página " + ordem + " excede o limite de 5 MB.");
        }
        String extensao = detectarFormatoPorMagicBytes(ordem, arquivo);
        String caminhoRelativo = PREFIXO_CAMINHO_CAPITULOS + capituloId + "/pagina-" + ordem + "-" + UUID.randomUUID()
                + "." + extensao;

        String contentType = switch (extensao) {
            case "png" -> "image/png";
            case "jpg" -> "image/jpeg";
            case "webp" -> "image/webp";
            default -> "application/octet-stream";
        };

        try {
            armazenamentoObjeto.salvarPaginaCapitulo(caminhoRelativo, arquivo.getBytes(), contentType);
        } catch (IOException ex) {
            throw new RegraDeNegocioExcecao("Erro ao salver a pagina " + ordem + " no armazenamento");
        }

        return caminhoRelativo;
    }

    private String detectarFormatoPorMagicBytes(int ordem, MultipartFile arquivo) {
        byte[] cabecalho = new byte[12];
        try (InputStream is = arquivo.getInputStream()) {
            int lidos = is.read(cabecalho);
            if (lidos < 12) {
                throw new RegraDeNegocioExcecao("Arquivo inválido na página " + ordem + ".");
            }
        } catch (IOException ex) {
            throw new RegraDeNegocioExcecao("Erro ao ler o arquivo da página " + ordem + ".");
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

}
