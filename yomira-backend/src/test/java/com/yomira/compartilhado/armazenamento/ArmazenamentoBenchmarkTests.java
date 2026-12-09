package com.yomira.compartilhado.armazenamento;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.Semaphore;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.stream.Stream;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest(classes = { ConfiguracaoArmazenamento.class, ArmazenamentoObjeto.class })
@EnabledIfSystemProperty(named = "benchmark.s3", matches = "true")
class ArmazenamentoBenchmarkTests {

    @Autowired
    private ArmazenamentoObjeto armazenamento;

    @Test
    void benchmarkUploadObraCompletaLeitorOnisciente() throws Exception {
        String provedor = System.getProperty("benchmark.provedor", "desconhecido");
        String pastaObraStr = System.getProperty(
                "benchmark.pastaObra",
                "../O Ponto de Vista do Leitor Onisciente");
        int capitulosSimultaneos = Integer.getInteger("benchmark.capitulosSimultaneos", 3);

        Path pastaObra = Path.of(pastaObraStr).toAbsolutePath().normalize();
        List<Path> pastasCapitulos;
        try (Stream<Path> stream = Files.list(pastaObra)) {
            pastasCapitulos = stream
                    .filter(Files::isDirectory)
                    .sorted(Comparator.comparing(p -> p.getFileName().toString()))
                    .toList();
        }
        assertFalse(pastasCapitulos.isEmpty(), "Nenhum capitulo encontrado em " + pastaObra);

        String obraId = UUID.randomUUID().toString();

        // Warm-up: garante buckets e pool HTTP aquecidos antes de cronometrar
        armazenamento.salvarPaginaCapitulo("benchmark-warmup/" + obraId + "/0.webp", new byte[] { 'R', 'I', 'F', 'F' },
                "image/webp");

        ConcurrentLinkedQueue<Long> latenciasMs = new ConcurrentLinkedQueue<>();
        AtomicInteger totalPaginas = new AtomicInteger(0);
        AtomicLong totalBytes = new AtomicLong(0);
        AtomicInteger erros = new AtomicInteger(0);
        Semaphore semaforoCapitulos = new Semaphore(capitulosSimultaneos);

        long inicioGeralNs = System.nanoTime();

        try (ExecutorService executorCapitulos = Executors.newVirtualThreadPerTaskExecutor();
                ExecutorService executorPaginas = Executors.newVirtualThreadPerTaskExecutor()) {

            List<Future<?>> futuresCapitulos = new ArrayList<>(pastasCapitulos.size());

            for (int idxCap = 0; idxCap < pastasCapitulos.size(); idxCap++) {
                final int numeroCap = idxCap + 1;
                final Path pastaCap = pastasCapitulos.get(idxCap);

                futuresCapitulos.add(executorCapitulos.submit(() -> {
                    semaforoCapitulos.acquire();
                    try {
                        List<Path> arquivosPaginas = listarImagens(pastaCap);
                        List<Future<?>> futuresPaginas = new ArrayList<>(arquivosPaginas.size());

                        for (int idxPag = 0; idxPag < arquivosPaginas.size(); idxPag++) {
                            final int numeroPag = idxPag + 1;
                            final Path arquivo = arquivosPaginas.get(idxPag);
                            final String nomeArquivo = arquivo.getFileName().toString();
                            final String contentType = detectarContentType(nomeArquivo);
                            final String chave = "capitulos/leitor-onisciente-" + obraId
                                    + "/cap-" + numeroCap + "/pag-" + numeroPag + "-" + nomeArquivo;

                            futuresPaginas.add(executorPaginas.submit(() -> {
                                long inicioPagNs = System.nanoTime();
                                try {
                                    byte[] conteudo = Files.readAllBytes(arquivo);
                                    armazenamento.salvarPaginaCapitulo(chave, conteudo, contentType);
                                    long duracaoMs = (System.nanoTime() - inicioPagNs) / 1_000_000L;
                                    latenciasMs.add(duracaoMs);
                                    totalPaginas.incrementAndGet();
                                    totalBytes.addAndGet(conteudo.length);
                                } catch (Exception ex) {
                                    erros.incrementAndGet();
                                }
                            }));
                        }

                        for (Future<?> f : futuresPaginas) {
                            f.get();
                        }
                    } finally {
                        semaforoCapitulos.release();
                    }
                    return null;
                }));
            }

            for (Future<?> f : futuresCapitulos) {
                f.get();
            }
        }

        long duracaoTotalMs = (System.nanoTime() - inicioGeralNs) / 1_000_000L;
        double duracaoSegundos = duracaoTotalMs / 1000.0;
        double totalMb = totalBytes.get() / (1024.0 * 1024.0);
        double paginasPorSegundo = totalPaginas.get() / Math.max(duracaoSegundos, 0.001);
        double mbPorSegundo = totalMb / Math.max(duracaoSegundos, 0.001);

        long[] ordenadas = latenciasMs.stream().mapToLong(Long::longValue).sorted().toArray();
        double mediaMs = ordenadas.length == 0 ? 0.0
                : Arrays.stream(ordenadas).average().orElse(0.0);
        long p50Ms = percentil(ordenadas, 0.50);
        long p95Ms = percentil(ordenadas, 0.95);
        long p99Ms = percentil(ordenadas, 0.99);
        long maxMs = ordenadas.length == 0 ? 0L : ordenadas[ordenadas.length - 1];

        System.out.printf(
                "BENCHMARK_RESULT|provedor=%s|capitulos=%d|paginas=%d|totalMb=%.1f|duracaoSeg=%.2f|pagPorSeg=%.1f|mbPorSeg=%.2f|mediaMs=%.1f|p50Ms=%d|p95Ms=%d|p99Ms=%d|maxMs=%d|erros=%d%n",
                provedor, pastasCapitulos.size(), totalPaginas.get(), totalMb, duracaoSegundos,
                paginasPorSegundo, mbPorSegundo, mediaMs, p50Ms, p95Ms, p99Ms, maxMs, erros.get());

        assertEquals(0, erros.get(), "Houve falhas no upload durante o benchmark de " + provedor);
    }

    private static List<Path> listarImagens(Path pastaCapitulo) throws IOException {
        try (Stream<Path> stream = Files.list(pastaCapitulo)) {
            return stream
                    .filter(Files::isRegularFile)
                    .filter(p -> {
                        String nome = p.getFileName().toString().toLowerCase(Locale.ROOT);
                        return nome.endsWith(".webp") || nome.endsWith(".jpg")
                                || nome.endsWith(".jpeg") || nome.endsWith(".png");
                    })
                    .sorted(Comparator.comparing(p -> p.getFileName().toString()))
                    .toList();
        }
    }

    private static String detectarContentType(String nomeArquivo) {
        String lower = nomeArquivo.toLowerCase(Locale.ROOT);
        if (lower.endsWith(".webp")) return "image/webp";
        if (lower.endsWith(".png")) return "image/png";
        return "image/jpeg";
    }

    private static long percentil(long[] ordenadas, double p) {
        if (ordenadas.length == 0) {
            return 0L;
        }
        int idx = (int) Math.ceil(p * ordenadas.length) - 1;
        return ordenadas[Math.max(0, Math.min(idx, ordenadas.length - 1))];
    }
}
