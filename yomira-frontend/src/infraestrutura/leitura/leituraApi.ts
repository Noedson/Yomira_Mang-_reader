import "server-only";
import { ErroApiYomira } from "../api/problemDetail";

import { requisitarApiServidor } from "@/infraestrutura/api/clienteServidor";

export interface PaginaCapitulo {
  ordem: number;
  urlImagem: string;
}

export interface CapituloDetalhe {
  id: string;
  obraId: string;
  numero: number;
  titulo: string | null;
  paginas: PaginaCapitulo[];
  criadoEm: string;
}

export interface ProgressoLeituraResposta {
  id: string
  obraId: string;
  capituloId: string;
  paginaAtual: number;
  concluido: boolean;
  atualizadoEm: string;
}

export async function buscarProgressoLeitura(
  obraId: string,
  tokenJwt: string): Promise<ProgressoLeituraResposta | null> {
  try { return await requisitarApiServidor<ProgressoLeituraResposta>(`/api/v1/leitura/progresso/obras/${encodeURIComponent(obraId)}`, { tokenJwt }); }
  catch (erro) {
    if (erro instanceof ErroApiYomira && erro.status === 404) {
      return null;
    }
    throw erro;
  }
}



export async function buscarCapituloPorId(
  capituloId: string,
  tokenJwt: string,
): Promise<CapituloDetalhe> {
  return requisitarApiServidor<CapituloDetalhe>(
    `/api/v1/capitulos/${encodeURIComponent(capituloId)}`,
    { tokenJwt },
  );
}

export async function registrarProgressoLeitura(
  capituloId: string,
  paginaAtual: number,
  tokenJwt: string,
): Promise<void> {
  await requisitarApiServidor<unknown>("/api/v1/leitura/progresso", {
    method: "PUT",
    tokenJwt,
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ capituloId, paginaAtual }),
  });
}
