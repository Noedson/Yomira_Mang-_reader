import "server-only";

import { requisitarApiServidor } from "../api/clienteServidor";

export type StatusBiblioteca =
    | "LENDO"
    | "PLANEJO_LER"
    | "CONCLUIDO"
    | "PAUSADO"
    | "ABANDONADO";

export interface ItemBibliotecaResumo {
    id: string;
    obraId: string;
    status: StatusBiblioteca;
    favorito: boolean;
    atualizadoEm: string;
}

export async function listarMinhaBiblioteca(
    tokenJwt: string,
): Promise<ItemBibliotecaResumo[]> {
    return requisitarApiServidor<ItemBibliotecaResumo[]>(
        "/api/v1/bibliotecas",
        { tokenJwt },
    );
}

export async function obterItemBibliotecaDaObra(
    obraId: string,
    tokenJwt: string,
): Promise<ItemBibliotecaResumo | null> {
    try {
        const itens = await listarMinhaBiblioteca(tokenJwt);
        return itens.find((item) => item.obraId === obraId) ?? null;
    } catch {
        return null;
    }
}