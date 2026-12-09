package com.yomira.compartilhado.armazenamento;

import java.net.URI;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.checksums.RequestChecksumCalculation;
import software.amazon.awssdk.core.checksums.ResponseChecksumValidation;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3Configuration;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;

@Configuration
@EnableConfigurationProperties(PropriedadesArmazenamento.class)
public class ConfiguracaoArmazenamento {

    private final PropriedadesArmazenamento propriedadesArmazenamento;

    ConfiguracaoArmazenamento(PropriedadesArmazenamento propriedadesArmazenamento) {
        this.propriedadesArmazenamento = propriedadesArmazenamento;
    }

    @Bean
    S3Client s3Cliente(PropriedadesArmazenamento propriedades) {
        return S3Client.builder()
                .endpointOverride(URI.create(propriedades.endpoint()))
                .region(Region.of(propriedades.regiao()))
                .credentialsProvider(StaticCredentialsProvider.create(
                        AwsBasicCredentials.create(propriedades.accessKey(), propriedades.secretKey())))
                .requestChecksumCalculation(RequestChecksumCalculation.WHEN_REQUIRED)
                .responseChecksumValidation(ResponseChecksumValidation.WHEN_REQUIRED)
                .serviceConfiguration(S3Configuration.builder()
                        .pathStyleAccessEnabled(true)
                        .build())
                .build();
    }

    @Bean
    S3Presigner s3Presigner(PropriedadesArmazenamento propriedades) {
        return S3Presigner.builder()
                .endpointOverride(URI.create(propriedades.endpoint()))
                .region(Region.of(propriedades.regiao()))
                .credentialsProvider(
                        StaticCredentialsProvider.create(
                                AwsBasicCredentials.create(propriedades.accessKey(), propriedades.secretKey())))
                .serviceConfiguration(S3Configuration.builder()
                        .pathStyleAccessEnabled(true)
                        .build())
                .build();
    }
}
