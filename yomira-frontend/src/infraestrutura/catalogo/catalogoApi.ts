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
    generos: GeneroResumo[];
}

export interface CapituloResumo {
    id: string
    nome: string | null;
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
}): Promise<PaginaSpring<ObraResumo>> {
    const query = new URLSearchParams();
    if (params?.titulo?.trim()) query.set("titulo", params.titulo.trim());
    if (params?.genero?.trim()) query.set("genero", params.genero.trim());
    if (params?.page !== undefined) query.set("page", String(params.page));
    if (params?.size !== undefined) query.set("size", String(params.size));

    const sufixo = query.toString() ? `?${query.toString()}` : "";
    return requisitarApiServidor<PaginaSpring<ObraResumo>>(
        `/api/v1/catalogo/obras${sufixo}`,
    );
}

export async function listarCapitulosDaObra(params?: {
    nome?: string;
}): Promise<PaginaSpring<CapituloResumo>> {
    const query = new URLSearchParams();
    if (params?.nome?.trim()) query.set("titulo", params.nome.trim());

    const sufixo = query.toString() ? `?${query.toString()}` : "";
    return requisitarApiServidor<ObraResumo>(
        `/api/v1/catalogo/obras${sufixo}`,
    );
}

export async function buscarObraPorSlug(slug: string): Promise<ObraResumo> {
    return requisitarApiServidor<ObraResumo>(
        `/api/v1/catalogo/obras/${encodeURIComponent(slug)}`,
    );
}

export async function buscarObraPorId(id: string): Promise<ObraResumo> {
    return requisitarApiServidor<ObraResumo>(
        `/api/v1/catalogo/obras/${encodeURIComponent(id)}`,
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