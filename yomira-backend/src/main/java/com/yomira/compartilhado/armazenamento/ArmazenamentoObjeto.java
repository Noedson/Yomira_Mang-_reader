package com.yomira.compartilhado.armazenamento;

import java.time.Duration;

import org.springframework.stereotype.Service;

import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.CreateBucketRequest;
import software.amazon.awssdk.services.s3.model.GetObjectRequest;
import software.amazon.awssdk.services.s3.model.HeadBucketRequest;
import software.amazon.awssdk.services.s3.model.NoSuchBucketException;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;
import software.amazon.awssdk.services.s3.model.S3Exception;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.GetObjectPresignRequest;

@Service
public class ArmazenamentoObjeto {

    private static final Duration DURACAO_URL_ASSINADA = Duration.ofMinutes(5);

    private final S3Client s3Client;
    private final S3Presigner s3Presigner;
    private final PropriedadesArmazenamento propriedades;

    /* Construtores */
    public ArmazenamentoObjeto(S3Client s3Client, S3Presigner s3Presigner, PropriedadesArmazenamento propriedades) {
        this.s3Client = s3Client;
        this.s3Presigner = s3Presigner;
        this.propriedades = propriedades;
    }

    public String salvarCapa(String chave, byte[] conteudo, String contentType) {
        String chaveLimpa = removerBarraInicial(chave); /* criaremmos esse metodo */
        garantirBucketExiste(propriedades.bucketCapas());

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
        String chaveLimpa = removerBarraInicial(chave); /* criaremmos esse metodo */
        garantirBucketExiste(propriedades.bucketCapitulos());

        s3Client.putObject(
                PutObjectRequest.builder()
                        .bucket(propriedades.bucketCapitulos())
                        .key(chaveLimpa)
                        .contentType(contentType)
                        .build(),
                RequestBody.fromBytes(conteudo));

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

    private void garantirBucketExiste(String bucket) {
        try {
            s3Client.headBucket(
                    HeadBucketRequest.builder()
                            .bucket(bucket)
                            .build());
        } catch (NoSuchBucketException ex) {
            s3Client.createBucket(CreateBucketRequest.builder()
                    .bucket(bucket)
                    .build());
        } catch (S3Exception ex) {
            if (ex.statusCode() == 404) {
                s3Client.createBucket(CreateBucketRequest.builder()
                        .bucket(bucket).build());
            } else {
                throw ex;
            }
        }
    }

    private String removerBarraInicial(String chave) {

        return chave.replaceFirst("^/+", "");

    }

}
