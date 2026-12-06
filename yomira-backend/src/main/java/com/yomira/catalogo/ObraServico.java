package com.yomira.catalogo;

import com.yomira.compartilhado.EventoAuditoriaModeracao;
import com.yomira.compartilhado.EventoObraExcluida;
import com.yomira.identidade.PapelUsuario;
import com.yomira.identidade.Usuario;

import com.yomira.compartilhado.tratamentoDeExcecao.RecursoNaoEncontradoExcecao;
import com.yomira.compartilhado.tratamentoDeExcecao.RegraDeNegocioExcecao;

import org.springframework.cache.annotation.Cacheable;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import org.springframework.web.multipart.MultipartFile;

import java.text.Normalizer;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class ObraServico {

    private final ObraRepositorio obraRepositorio;
    private final GeneroRepositorio generoRepositorio;
    private final ArmazenamentoCapaServico armazenamentoCapaServico;
    private final ApplicationEventPublisher eventPublisher;

    public ObraServico(ObraRepositorio obraRepositorio, GeneroRepositorio generoRepositorio,
            ArmazenamentoCapaServico armazenamentoCapaServico, ApplicationEventPublisher eventPublisher) {
        this.obraRepositorio = obraRepositorio;
        this.generoRepositorio = generoRepositorio;
        this.armazenamentoCapaServico = armazenamentoCapaServico;
        this.eventPublisher = eventPublisher;
    }

    @Transactional
    @CacheEvict(value = "obras-por-slug", allEntries = true)
    public DadoObraResposta cadastrar(DadosCadastroObra dados) {
        String tituloLimpo = dados.titulo().trim();
        String slug = gerarSlug(tituloLimpo);

        if (obraRepositorio.existsBySlugIgnoreCase(slug)) {
            throw new RegraDeNegocioExcecao("Já existe uma obra cadastrada com este título ou identificador.");
        }

        Obra novaObra = new Obra(
                tituloLimpo,
                slug,
                limparTextoOpcional(dados.sinopse()),
                limparTextoOpcional(dados.autor()),
                limparTextoOpcional(dados.artista()),
                dados.tipo(),
                dados.status());

        Obra obraSalva = obraRepositorio.save(novaObra);
        return DadoObraResposta.resposta(obraSalva);
    }

    @Transactional
    @CacheEvict(value = "obras-por-slug", allEntries = true)
    public DadoObraResposta atualizarMetadados(UUID id, DadosCadastroObra dados) {
        Obra obra = obraRepositorio.findById(id)
                .orElseThrow(() -> new RecursoNaoEncontradoExcecao("Obra não encontrada no catálogo."));

        String tituloLimpo = dados.titulo().trim();
        String novoSlug = gerarSlug(tituloLimpo);

        // Se o slug mudou, verifica se já não pertence a outra obra diferente
        if (!obra.getSlug().equalsIgnoreCase(novoSlug) && obraRepositorio.existsBySlugIgnoreCase(novoSlug)) {
            throw new RegraDeNegocioExcecao("Já existe outra obra utilizando o título/identificador informado.");
        }

        obra.atualizarMetadados(
                tituloLimpo,
                novoSlug,
                limparTextoOpcional(dados.sinopse()),
                limparTextoOpcional(dados.autor()),
                limparTextoOpcional(dados.artista()),
                dados.tipo(),
                dados.status());

        return DadoObraResposta.resposta(obra);
    }

    @Transactional(readOnly = true)
    public Page<DadoObraResposta> listar(String termoBusca, String generoSlug, Pageable paginacao,
            boolean incluirDesativadas) {

        boolean temBusca = termoBusca != null && !termoBusca.isBlank();
        boolean temGenero = generoSlug != null && !generoSlug.isBlank();

        if (paginacao.getPageNumber() > 20) {
            throw new RegraDeNegocioExcecao("Limite Atingido!!");
        }

        if (temBusca && termoBusca.trim().length() < 3) {

            throw new RegraDeNegocioExcecao("O termo de busca deve possuir 3 caracteres");

        }

        if (incluirDesativadas) {
            if (temBusca && temGenero) {
                return obraRepositorio.findByTituloContainingIgnoreCaseAndGenerosSlugIgnoreCase(
                        termoBusca.trim(), generoSlug.trim(), paginacao).map(DadoObraResposta::resposta);
            }

            if (temBusca) {
                return obraRepositorio.findByTituloContainingIgnoreCase(termoBusca.trim(), paginacao)
                        .map(DadoObraResposta::resposta);
            }

            if (temGenero) {
                return obraRepositorio.findByGenerosSlugIgnoreCase(generoSlug.trim(), paginacao)
                        .map(DadoObraResposta::resposta);
            }

            return obraRepositorio.findAll(paginacao).map(DadoObraResposta::resposta);
        }

        if (temBusca && temGenero) {
            return obraRepositorio
                    .findByAtivaTrueAndTituloContainingIgnoreCaseAndGenerosSlugIgnoreCase(termoBusca.trim(),
                            generoSlug.trim(), paginacao)
                    .map(DadoObraResposta::resposta);

        }

        if (temBusca) {

            return obraRepositorio.findByAtivaTrueAndTituloContainingIgnoreCase(termoBusca.trim(), paginacao)
                    .map(DadoObraResposta::resposta);

        }

        if (temGenero) {

            return obraRepositorio.findByAtivaTrueAndGenerosSlugIgnoreCase(generoSlug.trim(), paginacao)
                    .map(DadoObraResposta::resposta);

        }

        return obraRepositorio.findByAtivaTrue(paginacao).map(DadoObraResposta::resposta);
    }

    @Transactional(readOnly = true)
    @Cacheable(value = "obras-por-slug", key = "#slug.trim().toLowerCase() + ':' + #incluirDesativadas")
    public DadoObraResposta buscarPorSlug(String slug, boolean incluirDesativadas) {
        Obra obra = obraRepositorio.findBySlugIgnoreCase(slug.trim())
                .orElseThrow(() -> new RecursoNaoEncontradoExcecao("Obra não encontrada no catálogo."));

        if (!obra.isAtiva() && !incluirDesativadas) {
            throw new RecursoNaoEncontradoExcecao("Obra não encontrada no catalogo");
        }

        return DadoObraResposta.resposta(obra);
    }

    @Transactional
    @CacheEvict(value = "generos", allEntries = true)
    public DadosGeneroResposta cadastrarGenero(DadosCadastroGenero dados) {
        String nomeLimpo = dados.nome().trim();
        String slug = gerarSlug(nomeLimpo);

        if (generoRepositorio.existsBySlugIgnoreCase(slug)) {
            throw new RegraDeNegocioExcecao("Já existe um genero cadastrado com este nome");
        }

        Genero novGenero = generoRepositorio.save(new Genero(nomeLimpo, slug));
        return DadosGeneroResposta.reposta(novGenero);
    }

    @Transactional(readOnly = true)
    @Cacheable("generos")
    public List<DadosGeneroResposta> listarGenero() {

        return generoRepositorio.findAllByOrderByNomeAsc()
                .stream()
                .map(DadosGeneroResposta::reposta)
                .toList();
    }

    @Transactional
    @CacheEvict(value = "obras-por-slug", allEntries = true)
    public DadoObraResposta definirGeneroDaObra(UUID obraId, Set<UUID> generosIds) {

        Obra obra = obraRepositorio.findById(obraId)
                .orElseThrow(() -> new RecursoNaoEncontradoExcecao("Obra não encontrado no catalogo"));
        List<Genero> generosEncontrados = generoRepositorio.findAllById(generosIds);

        if (generosEncontrados.size() != generosIds.size()) {
            throw new RecursoNaoEncontradoExcecao("Um ou mais generos informados não existe no catálogo");
        }

        obra.definirGeneros(new HashSet<>(generosEncontrados));
        return DadoObraResposta.resposta(obra);
    }

    @Transactional
    @CacheEvict(value = "obras-por-slug", allEntries = true)
    public DadoObraResposta atualizarCapa(UUID obraId, MultipartFile arquivoCapa) {
        Obra obra = obraRepositorio.findById(obraId)
                .orElseThrow(() -> new RecursoNaoEncontradoExcecao("Obra não Encontrado no catalogo."));

        if (obra.getUrlCapa() != null && !obra.getUrlCapa().isBlank()) {
            throw new RegraDeNegocioExcecao(
                    "Esta obra já possui capa definida. Apenas a Moderação e Administradores podem substituir capas existentes");
        }

        String novaUrlCapa = armazenamentoCapaServico.validarEArmazenarCapa(obra.getId(), arquivoCapa);
        obra.atualizarCapa(novaUrlCapa);
        return DadoObraResposta.resposta(obra);
    }

    @Transactional
    @CacheEvict(value = "obras-por-slug", allEntries = true)
    public DadoObraResposta substituirCapaModeracao(UUID obraId, MultipartFile arquivoCapa) {
        Obra obra = obraRepositorio.findById(obraId)
                .orElseThrow(() -> new RecursoNaoEncontradoExcecao("Obra não encontrada no catálogo."));

        String novaUrlCapa = armazenamentoCapaServico.validarEArmazenarCapa(obra.getId(), arquivoCapa);
        obra.atualizarCapa(novaUrlCapa);
        return DadoObraResposta.resposta(obra);
    }

    @Transactional(readOnly = true)
    public boolean existeObraPorId(UUID obraId) {
        return obraRepositorio.existsById(obraId);
    }

    @Transactional(readOnly = true)
    public boolean existeObraVisivelPorId(UUID id, boolean incluirDesativadas) {
        if (incluirDesativadas) {
            return obraRepositorio.existsById(id);
        }
        return obraRepositorio.existsByIdAndAtivaTrue(id);
    }

    @Transactional(readOnly = true)
    public DadoObraResposta buscarPorId(UUID obraId, boolean incluirDesativadas) {
        Obra obra = obraRepositorio.findById(obraId)
                .orElseThrow(() -> new RecursoNaoEncontradoExcecao("Obra não encontrada no catálogo."));
        if (!obra.isAtiva() && !incluirDesativadas) {
            throw new RecursoNaoEncontradoExcecao("Obra não encontrada no catálogo.");
        }
        return DadoObraResposta.resposta(obra);
    }

    @Transactional(readOnly = true)
    public DadoObraResposta buscarPorId(UUID obraId) {
        return buscarPorId(obraId, true);
    }

    @Transactional(readOnly = true)
    public Map<UUID, DadoObraResposta> buscarMapaPorIds(Set<UUID> obrasId) {
        if (obrasId == null) {
            return Map.of();
        }

        return obraRepositorio.findAllById(obrasId).stream()
                .collect(Collectors.toMap(Obra::getId, DadoObraResposta::resposta));
    }

    // --- Métodos Utilitários de Higienização e Segurança ---

    String gerarSlug(String titulo) {
        String semAcentos = Normalizer.normalize(titulo, Normalizer.Form.NFKD)
                .replaceAll("\\p{M}", "");

        String slug = semAcentos.toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-|-$)", "");

        if (slug.isBlank()) {
            throw new RegraDeNegocioExcecao(
                    "O título informado não contém caracteres alfanuméricos válidos para gerar a URL da obra.");
        }

        return slug;
    }

    private String limparTextoOpcional(String texto) {
        if (texto == null || texto.isBlank()) {
            return null;
        }
        return texto.trim();
    }

    @Transactional
    @CacheEvict(value = "obras-por-slug", allEntries = true)
    public DadoObraResposta desativar(Usuario responsavel, UUID obraId, String motivo) {
        Obra obra = obraRepositorio.findById(obraId)
                .orElseThrow(() -> new RecursoNaoEncontradoExcecao("Obra não encontrada no catálogo"));

        if (!obra.isAtiva()) {
            throw new RegraDeNegocioExcecao("Esta obra já está desativada");
        }

        eventPublisher.publishEvent(new EventoAuditoriaModeracao(
                responsavel.getId(),
                responsavel.getPapel().name(),
                responsavel.getPapel() == PapelUsuario.MODERADOR,
                "DESATIVACAO_OBRA",
                "A obra " + obra.getTitulo() + " Foi desativada pelo " + responsavel.getPapel().name()
                        + responsavel.getNomeExibicao(),
                motivo));

        obra.desativar();
        return DadoObraResposta.resposta(obra);
    }

    @Transactional
    @CacheEvict(value = "obras-por-slug", allEntries = true)
    public DadoObraResposta reativar(Usuario responsavel, UUID obraId, String motivo) {
        Obra obra = obraRepositorio.findById(obraId)
                .orElseThrow(() -> new RecursoNaoEncontradoExcecao("Obra não encontrada no catálogo"));

        if (obra.isAtiva()) {
            throw new RegraDeNegocioExcecao("Esta obra já está ativa");
        }

        eventPublisher.publishEvent(new EventoAuditoriaModeracao(
                responsavel.getId(),
                responsavel.getPapel().name(),
                responsavel.getPapel() == PapelUsuario.MODERADOR,
                "REATIVACAO_OBRA",
                "A obra " + obra.getTitulo() + " Foi reativada pelo " + responsavel.getPapel().name()
                        + responsavel.getNomeExibicao(),
                motivo));

        obra.reativar();
        return DadoObraResposta.resposta(obra);
    }

    @Transactional
    @CacheEvict(value = "obras-por-slug", allEntries = true)
    public void excluirDefinitivamente(Usuario responsavel, UUID obraId, String motivo) {
        Obra obra = obraRepositorio.findById(obraId)
                .orElseThrow(() -> new RecursoNaoEncontradoExcecao("Obra não encontrada no catalogo"));

        eventPublisher.publishEvent(new EventoAuditoriaModeracao(
                responsavel.getId(),
                responsavel.getPapel().name(),
                responsavel.getPapel() == PapelUsuario.MODERADOR,
                "EXCLUSAO_OBRA",
                "A obra " + obra.getTitulo() + " Foi excluida Definifivamenteo pelo " + responsavel.getPapel().name()
                        + responsavel.getNomeExibicao(),
                motivo));
        eventPublisher.publishEvent(new EventoObraExcluida(obraId, obra.getUrlCapa()));
        obraRepositorio.delete(obra);
    }
}