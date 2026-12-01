package com.yomira.catalogo;

import java.io.IOException;
import java.io.InputStream;
import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import com.yomira.compartilhado.armazenamento.ArmazenamentoObjeto;
import com.yomira.compartilhado.tratamentoDeExcecao.RegraDeNegocioExcecao;

@Service
class ArmazenamentoCapaServico {

    private static final long TAMANHO_MAXIMO_BYTES = 5L * 1024 * 1024; // 5 Mb
    private final ArmazenamentoObjeto armazenamentoObjeto;

    public ArmazenamentoCapaServico(ArmazenamentoObjeto armazenamentoObjeto) {
        this.armazenamentoObjeto = armazenamentoObjeto;
    }

    String validarEArmazenarCapa(UUID obraId, MultipartFile arquivo) {
        if (arquivo == null || arquivo.isEmpty()) {
            throw new RegraDeNegocioExcecao("O arquivo de imagem da capa é obrgatória");
        }

        if (arquivo.getSize() > TAMANHO_MAXIMO_BYTES) {
            throw new RegraDeNegocioExcecao("A imagem não pode ultrapassar 5MB");
        }

        String extensaoReal = detectarFormatoPorMagic(arquivo);

        // Ignora completament o getOriginalFileName() do usuário (prevenção contra o
        // Path Traversal)
        String chaveObjeto = obraId + "/" + UUID.randomUUID() + "." + extensaoReal;
        String contentType = switch (extensaoReal) {
            case "png" -> "image/png";
            case "jpg" -> "image/jpg";
            case "webp" -> "image/webp";
            default -> "application/octe-stream";
        };

        try {
            return armazenamentoObjeto.salvarCapa(chaveObjeto, arquivo.getBytes(), contentType);
        } catch (IOException ex) {
            throw new RegraDeNegocioExcecao("Não foi possivel ler os bytes da capa para Armazenamento");
        }

    }

    private String detectarFormatoPorMagic(MultipartFile arquivo) {
        byte[] cabecalho = new byte[12];
        try (InputStream is = arquivo.getInputStream()) {
            int lidos = is.read(cabecalho);
            if (lidos < 12) {
                throw new RegraDeNegocioExcecao("Arquivo Invalido");
            }

        } catch (IOException ex) {
            throw new RegraDeNegocioExcecao("Não foi possivel ler o arquivo de imagem enviado");
        }
        // 1. verifica o PNG: 89 50 4E 0D 1A 0A
        if ((cabecalho[0] & 0xFF) == 0x89 && cabecalho[1] == 0x50 && cabecalho[2] == 0x4E && cabecalho[3] == 0x47) {
            return "png";
        }

        // 2. Verifica JPEG: FF D8 FF
        if ((cabecalho[0] & 0xFF) == 0xFF && (cabecalho[1] & 0xFF) == 0xD8 && (cabecalho[2] & 0xFF) == 0xFF) {
            return "jpg";
        }
        // 3. Verifica WebP: "RIFF" (0..3) e "WEBP" (8..11)
        if (cabecalho[0] == 'R' && cabecalho[1] == 'I' && cabecalho[2] == 'F' && cabecalho[3] == 'F'
                && cabecalho[8] == 'W' && cabecalho[9] == 'E' && cabecalho[10] == 'B' && cabecalho[11] == 'P') {
            return "webp";
        }
        throw new RegraDeNegocioExcecao(
                "Formato de arquivo não permitido. Apenas imagens reais PNG, JPEG ou WebP são aceitas.");
    }
}
