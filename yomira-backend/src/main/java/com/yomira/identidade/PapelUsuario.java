package com.yomira.identidade;

/**
 * Papeis globais de autorizalçai na plataforma YOMIRA
 * 
 * <p>
 * Nota arquitetural: Papeis locais de SCANs e status de apoiador/assinante
 * são conceitors indepedentes e não pertencem a esta enumeração
 **/

public enum PapelUsuario {
    LEITOR,
    UPLOADER,
    MODERADOR,
    ADMINISTRADOR

}
