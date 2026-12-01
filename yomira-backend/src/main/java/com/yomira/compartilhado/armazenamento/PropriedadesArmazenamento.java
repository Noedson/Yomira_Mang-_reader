package com.yomira.compartilhado.armazenamento;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "yomira.armazenamento")
public record PropriedadesArmazenamento(
        String endpoint,
        String regiao,
        String accessKey,
        String secretKey,
        String bucketCapas,
        String bucketCapitulos,
        String urlPublicaCapas

) {

}
