package com.yomira.compartilhado.armazenamento;

import java.time.Duration;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import jakarta.annotation.PostConstruct;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.CreateBucketRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.HeadBucketRequest;
import software.amazon.awssdk.services.s3.model.NoSuchBucketException;
import software.amazon.awssdk.services.s3.model.PutBucketPolicyRequest;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.S3Exception;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;

import software.amazon.awssdk.services.s3.model.DeleteObjectRequest;

import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;

@Service
public class ArmazenamentoObjeto {

    private static final Logger log = LoggerFactory.getLogger(ArmazenamentoObjeto.class);
    private static final Duration DURACAO_URL_ASSINADA = Duration.ofMinutes(5);

    private final S3Client s3Client;
    private final S3Presigner s3Presigner;
    private final PropriedadesArmazenamento propriedades;
    private volatile boolean politicaPublicaCapasAplicada = false;
    private final Set<String> bucketsVerificados = ConcurrentHashMap.newKeySet();
    private final Semaphore semaforoUpload = new Semaphore(12);

    public ArmazenamentoObjeto(S3Client s3Client, S3Presigner s3Presigner, PropriedadesArmazenamento propriedades) {
        this.s3Client = s3Client;
        this.s3Presigner = s3Presigner;
        this.propriedades = propriedades;
    }

    @PostConstruct
    void inicializarBucketsNaSubida() {
        try {
            garantirBucketCapasPublicoSomenteLeitura();
            garantirBucketExiste(propriedades.bucketCapitulos());
        } catch (SdkException ex) {
            log.warn("Object Storage indisponível na subida; os buckets serão validados no primeiro upload.", ex);
        }
    }

    public String salvarCapa(String chave, byte[] conteudo, String contentType) {
        String chaveLimpa = removerBarraInicial(chave);
        garantirBucketCapasPublicoSomenteLeitura();

        s3Client.putObject(
                PutObjectRequest.builder()
                        .bucket(propriedades.bucketCapas())
                        .key(chaveLimpa)
                        .contentType(contentType)
                        .build(),
                RequestBody.fromBytes(conteudo));

        String base = propriedades.urlPublicaCapas().replaceAll("/+$", "");
        return base + "/" + chaveLimpa;
    }

    public void salvarPaginaCapitulo(String chave, byte[] conteudo, String contentType) {
        String chaveLimpa = removerBarraInicial(chave);
        garantirBucketExiste(propriedades.bucketCapitulos());

        try {
            semaforoUpload.acquire();
            try {
                s3Client.putObject(
                        PutObjectRequest.builder()
                                .bucket(propriedades.bucketCapitulos())
                                .key(chaveLimpa)
                                .contentType(contentType)
                                .build(),
                        RequestBody.fromBytes(conteudo));
            } finally {
                semaforoUpload.release();
            }
        } catch (InterruptedException ex) {

            Thread.currentThread().interrupt();
            throw new IllegalStateException("Uploade de pagina interrompida");

        }

    }

    public void removerPaginaCapitulo(String chave) {
        if (chave == null || chave.isBlank()) {
            return;
        }
        String chaveLimpa = removerBarraInicial(chave);
        try {
            s3Client.deleteObject(
                    DeleteObjectRequest.builder()
                            .bucket(propriedades.bucketCapitulos())
                            .key(chaveLimpa)
                            .build());
        } catch (SdkException ex) {
            log.warn("Não foi possivel remover objeto antigo '{}' do bucket '{}' ", chaveLimpa,
                    propriedades.bucketCapitulos(), ex);
        }
    }

    public void removerCapaPorUrl(String urlCapa) {
        if (urlCapa == null || urlCapa.isBlank()) {
            return;
        }

        String base = propriedades.urlPublicaCapas().replaceAll("/+$", "/");

        if (!urlCapa.startsWith(base)) {
            return;
        }

        String chaveLimpa = removerBarraInicial(urlCapa.substring(base.length()));

        if (chaveLimpa.isBlank()) {
            return;
        }

        try {
            s3Client.deleteObject(
                    DeleteObjectRequest.builder()
                            .bucket(propriedades.bucketCapas())
                            .key(chaveLimpa).build());
        } catch (SdkException ex) {
            log.warn("Não foi possivel remover capa {} do bucket {}", chaveLimpa, propriedades.bucketCapas());
        }

    }

    public String gerarUrlAssinadaPagina(String chave) {
        String chaveLimpa = removerBarraInicial(chave);

        GetObjectRequest getRequest = GetObjectRequest.builder()
                .bucket(propriedades.bucketCapitulos())
                .key(chaveLimpa)
                .build();

        GetObjectPresignRequest presignRequest = GetObjectPresignRequest.builder()
                .signatureDuration(DURACAO_URL_ASSINADA)
                .getObjectRequest(getRequest)
                .build();

        return s3Presigner.presignGetObject(presignRequest).url().toString();
    }

    private void garantirBucketCapasPublicoSomenteLeitura() {
        String bucketCapas = propriedades.bucketCapas();
        garantirBucketExiste(bucketCapas);

        if (politicaPublicaCapasAplicada) {
            return;
        }

        // Privilégio mínimo: libera APENAS s3:GetObject (leitura individual de imagem),
        // mantendo listagem (s3:ListBucket), escrita e exclusão bloqueadas para
        // anônimos.
        String politicaJson = """
                {
                  "Version": "2012-10-17",
                  "Statement": [
                    {
                      "Sid": "LeituraPublicaApenasDeCapas",
                      "Effect": "Allow",
                      "Principal": "*",
                      "Action": ["s3:GetObject"],
                      "Resource": ["arn:aws:s3:::%s/*"]
                    }
                  ]
                }
                """.formatted(bucketCapas);

        try {
            s3Client.putBucketPolicy(
                    PutBucketPolicyRequest.builder()
                            .bucket(bucketCapas)
                            .policy(politicaJson)
                            .build());
            politicaPublicaCapasAplicada = true;
            log.info("Política pública de leitura (s3:GetObject) aplicada com sucesso no bucket '{}'.", bucketCapas);
        } catch (S3Exception ex) {
            if (ex.statusCode() == 501) {
                politicaPublicaCapasAplicada = true;
                log.info("Provedor S3 não implementa PutBucketPolicy no bucket '{}' (status 501); assumindo acesso público configurado no provedor.",
                        bucketCapas);
            } else {
                log.warn("Provedor S3 não aceitou PutBucketPolicy automático no bucket '{}' (status {}).",
                        bucketCapas, ex.statusCode());
            }
        }
    }

    private void garantirBucketExiste(String bucket) {
        if (bucketsVerificados.contains(bucket)) {
            return;
        }
        try {
            s3Client.headBucket(
                    HeadBucketRequest.builder()
                            .bucket(bucket)
                            .build());
            bucketsVerificados.add(bucket);
        } catch (NoSuchBucketException ex) {
            s3Client.createBucket(CreateBucketRequest.builder()
                    .bucket(bucket)
                    .build());
            bucketsVerificados.add(bucket);
        } catch (S3Exception ex) {
            if (ex.statusCode() == 404) {
                s3Client.createBucket(CreateBucketRequest.builder()
                        .bucket(bucket)
                        .build());
                bucketsVerificados.add(bucket);
            } else {
                throw ex;
            }
        }
    }

    private String removerBarraInicial(String chave) {
        return chave.replaceFirst("^/+", "");
    }

}