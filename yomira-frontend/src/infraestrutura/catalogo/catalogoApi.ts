import "server-only";

import { requisitarApiServidor } from "@/infraestrutura/api/clienteServidor";

export interface GeneroResumo {
    id: string;
    nome: string;
    slug: string;
}

export interface ObraResumo {
    id: string;
    titulo: string;
    slug: string;
    sinopse: string | null;
    autor: string | null;
    artista: string | null;
    tipo: "MANGA" | "MANHWA" | "MANHUA" | "WEBTOON";
    status: "EM_LANCAMENTO" | "HIATO" | "FINALIZADA" | "CANCELADA";
    urlCapa: string | null;
    ativa: boolean
    generos: GeneroResumo[];
    criadoEm: string;
    atualizadoEm: string;
}

export interface CapituloResumo {
    id: string;
    obraId: string;
    numero: number;
    titulo: string | null;
    criadoEm: string;
}

export interface PaginaSpring<T> {
    content: T[];
    totalElements: number;
    totalPages: number;
    number: number;
    size: number;
}

export async function listarObrasPublicas(params?: {
    titulo?: string;
    genero?: string;
    page?: number;
    size?: number;
    tokenJwt?: string;
}): Promise<PaginaSpring<ObraResumo>> {
    const query = new URLSearchParams();
    if (params?.titulo?.trim()) query.set("titulo", params.titulo.trim());
    if (params?.genero?.trim()) query.set("genero", params.genero.trim());
    if (params?.page !== undefined) query.set("page", String(params.page));
    if (params?.size !== undefined) query.set("size", String(params.size));

    const sufixo = query.toString() ? `?${query.toString()}` : "";
    return requisitarApiServidor<PaginaSpring<ObraResumo>>(
        `/api/v1/catalogo/obras${sufixo}`,
        params?.tokenJwt ? { tokenJwt: params.tokenJwt } : undefined,
    );
}

export async function listarCapitulosDaObra(
    obraId: string,
    tokenJwt: string,
): Promise<CapituloResumo[]> {

    return requisitarApiServidor<CapituloResumo[]>(
        `/api/v1/capitulos/obras/${encodeURIComponent(obraId)}`,
        { tokenJwt }
    )

}

export async function buscarObraPorSlug(slug: string): Promise<ObraResumo> {
    return requisitarApiServidor<ObraResumo>(
        `/api/v1/catalogo/obras/${encodeURIComponent(slug)}`,

    );
}

export async function buscarObraPorId(
    id: string,
    tokenJwt?: string,): Promise<ObraResumo> {
    return requisitarApiServidor<ObraResumo>(
        `/api/v1/catalogo/obras/id/${encodeURIComponent(id)}`,
        tokenJwt ? { tokenJwt } : undefined,
    );
}

export function formatarStatusObra(status: ObraResumo["status"]): string {
    const mapa: Record<ObraResumo["status"], string> = {
        EM_LANCAMENTO: "Em andamento",
        HIATO: "Em hiato",
        FINALIZADA: "Finalizada",
        CANCELADA: "Cancelada",
    };
    return mapa[status] ?? status;
}
export async function listarGenerosPublicos(): Promise<GeneroResumo[]> {

    return requisitarApiServidor<GeneroResumo[]>(
        "/api/v1/catalogo/obras/generos"
    )

}