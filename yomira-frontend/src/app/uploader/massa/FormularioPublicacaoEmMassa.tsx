"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
    acaoNotificarLoteCapitulos,
    type ResultadoItemLote,
} from "@/infraestrutura/catalogo/acoesUploader";
import type { ObraResumo } from "@/infraestrutura/catalogo/catalogoApi";

type StatusItem = "aguardando" | "enviando" | "publicado" | "duplicado" | "erro";

interface ItemFilaCapitulo {
    idLocal: string;
    origem: string;
    numero: string;
    titulo: string;
    arquivos: File[];
    status: StatusItem;
    mensagem?: string;
}

interface PropriedadesFormularioMassa {
    obras: ObraResumo[];
    obraInicialId?: string;
}

const TIPOS_IMAGEM_ACEITOS = new Set(["image/png", "image/jpeg", "image/webp"]);

function extrairNumeroSugerido(nomePasta: string): string {
    const correspondencia = nomePasta.match(/(\d+(?:[.,]\d+)?)/);
    if (!correspondencia) return "";
    return correspondencia[1].replace(",", ".").replace(/^0+(?=\d)/, "");
}

function ordenarNatural(a: string, b: string): number {
    return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
}

export function FormularioPublicacaoEmMassa({
    obras,
    obraInicialId,
}: PropriedadesFormularioMassa) {
    const [obraId, setObraId] = useState(
        obraInicialId && obras.some((o) => o.id === obraInicialId)
            ? obraInicialId
            : (obras[0]?.id ?? ""),
    );
    const [fila, setFila] = useState<ItemFilaCapitulo[]>([]);
    const [publicando, setPublicando] = useState(false);
    const [resumoNotificacao, setResumoNotificacao] = useState<string | null>(null);

    const inputPastaRef = useRef<HTMLInputElement>(null);
    const pararRef = useRef(false);

    function aoSelecionarPastaRaiz(e: React.ChangeEvent<HTMLInputElement>) {
        const arquivos = Array.from(e.target.files ?? []);
        if (arquivos.length === 0) return;

        const grupos = new Map<string, File[]>();

        for (const arquivo of arquivos) {
            if (!TIPOS_IMAGEM_ACEITOS.has(arquivo.type)) continue;

            const caminhoRelativo = arquivo.webkitRelativePath || arquivo.name;
            const partes = caminhoRelativo.split("/").filter(Boolean);
            // Ex.: "Manga/Cap 01/001.png" -> pasta "Cap 01"; "Cap 01/001.png" -> "Cap 01"
            const nomePasta =
                partes.length >= 2 ? partes[partes.length - 2] : "Capítulo";

            const lista = grupos.get(nomePasta) ?? [];
            lista.push(arquivo);
            grupos.set(nomePasta, lista);
        }

        const novosItens: ItemFilaCapitulo[] = Array.from(grupos.entries())
            .sort(([pastaA], [pastaB]) => ordenarNatural(pastaA, pastaB))
            .map(([nomePasta, imagens]) => {
                imagens.sort((a, b) => ordenarNatural(a.name, b.name));
                return {
                    idLocal: crypto.randomUUID(),
                    origem: nomePasta,
                    numero: extrairNumeroSugerido(nomePasta),
                    titulo: "",
                    arquivos: imagens,
                    status: "aguardando",
                };
            });

        setFila((atual) => [...atual, ...novosItens]);
        setResumoNotificacao(null);
        e.target.value = "";
    }

    function adicionarManual() {
        setFila((atual) => [
            ...atual,
            {
                idLocal: crypto.randomUUID(),
                origem: "Manual",
                numero: "",
                titulo: "",
                arquivos: [],
                status: "aguardando",
            },
        ]);
        setResumoNotificacao(null);
    }

    function atualizarItem(idLocal: string, parcial: Partial<ItemFilaCapitulo>) {
        setFila((atual) =>
            atual.map((item) =>
                item.idLocal === idLocal ? { ...item, ...parcial } : item,
            ),
        );
    }

    function aoSelecionarArquivosManuais(
        idLocal: string,
        e: React.ChangeEvent<HTMLInputElement>,
    ) {
        const selecionados = Array.from(e.target.files ?? []).filter((f) =>
            TIPOS_IMAGEM_ACEITOS.has(f.type),
        );
        selecionados.sort((a, b) => ordenarNatural(a.name, b.name));
        atualizarItem(idLocal, { arquivos: selecionados, status: "aguardando", mensagem: undefined });
        e.target.value = "";
    }

    function removerItem(idLocal: string) {
        setFila((atual) => atual.filter((item) => item.idLocal !== idLocal));
    }

    async function iniciarPublicacao(apenasErros = false) {
        if (!obraId || fila.length === 0 || publicando) return;

        setPublicando(true);
        setResumoNotificacao(null);
        pararRef.current = false;

        const candidatos = fila.filter((item) =>
            apenasErros
                ? item.status === "erro"
                : item.status === "aguardando" || item.status === "erro",
        );

        const numerosPublicados: number[] = [];
        let indiceAtual = 0;
        const CONCORRENCIA_CAPITULOS = 3;

        async function processarTrabalhador() {
            while (indiceAtual < candidatos.length && !pararRef.current) {
                const item = candidatos[indiceAtual++];
                if (!item) break;

                if (!item.numero.trim() || item.arquivos.length === 0) {
                    atualizarItem(item.idLocal, {
                        status: "erro",
                        mensagem: "Informe o número e ao menos 1 imagem válida.",
                    });
                    continue;
                }

                atualizarItem(item.idLocal, { status: "enviando", mensagem: "Enviando páginas..." });

                const formData = new FormData();
                formData.set("obraId", obraId);
                formData.set("numero", item.numero.trim());
                formData.set("titulo", item.titulo.trim());
                for (const arquivo of item.arquivos) {
                    formData.append("arquivos", arquivo);
                }

                try {
                    const resposta = await fetch("/api/uploader", {
                        method: "POST",
                        body: formData,
                    });
                    const resultado = (await resposta.json()) as ResultadoItemLote;

                    atualizarItem(item.idLocal, {
                        status: resultado.status,
                        mensagem: resultado.mensagem,
                    });

                    if (resultado.status === "publicado") {
                        const numeroVal = Number(item.numero.trim().replace(",", "."));
                        if (!Number.isNaN(numeroVal)) {
                            numerosPublicados.push(numeroVal);
                        }
                    }
                } catch {
                    atualizarItem(item.idLocal, {
                        status: "erro",
                        mensagem: "Falha de conexão ao enviar capítulo.",
                    });
                }
            }
        }

        const totalWorkers = Math.min(CONCORRENCIA_CAPITULOS, candidatos.length);
        await Promise.all(
            Array.from({ length: totalWorkers }, () => processarTrabalhador()),
        );

        if (numerosPublicados.length > 0) {
            const numeroInicial = Math.min(...numerosPublicados);
            const numeroFinal = Math.max(...numerosPublicados);
            const respNotif = await acaoNotificarLoteCapitulos(
                obraId,
                numerosPublicados.length,
                numeroInicial,
                numeroFinal,
            );
            setResumoNotificacao(
                respNotif.erro
                    ? `Capítulos publicados, mas houve erro ao notificar: ${respNotif.erro}`
                    : `Notificação consolidada enviada para os seguidores (${numerosPublicados.length} capítulo(s)).`,
            );
        }

        setPublicando(false);
    }

    const total = fila.length;
    const publicados = fila.filter((i) => i.status === "publicado").length;
    const duplicados = fila.filter((i) => i.status === "duplicado").length;
    const erros = fila.filter((i) => i.status === "erro").length;
    const concluidos = publicados + duplicados + erros;
    const percentual = total > 0 ? Math.round((concluidos / total) * 100) : 0;

    return (
        <div className="space-y-6">
            {/* Seleção da obra */}
            <div>
                <label className="block text-sm font-medium text-texto-principal">
                    Obra de destino
                </label>
                <select
                    value={obraId}
                    disabled={publicando}
                    onChange={(e) => setObraId(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-borda-sutil bg-superficie px-3.5 py-2.5 text-sm text-texto-principal"
                >
                    {obras.map((obra) => (
                        <option key={obra.id} value={obra.id}>
                            {obra.titulo}
                        </option>
                    ))}
                </select>
            </div>

            {/* Ações de entrada híbrida */}
            <div className="flex flex-wrap items-center gap-3">
                <input
                    ref={inputPastaRef}
                    type="file"
                    multiple
                    webkitdirectory=""
                    onChange={aoSelecionarPastaRaiz}
                    className="hidden"
                />
                <button
                    type="button"
                    disabled={publicando}
                    onClick={() => inputPastaRef.current?.click()}
                    className="rounded-lg bg-marca px-4 py-2 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-50"
                >
                    Selecionar pasta raiz
                </button>
                <button
                    type="button"
                    disabled={publicando}
                    onClick={adicionarManual}
                    className="rounded-lg border border-borda-sutil bg-superficie px-4 py-2 text-sm font-medium text-texto-principal transition hover:bg-superficie-elevada disabled:opacity-50"
                >
                    + Adicionar capítulo manual
                </button>
                {fila.length > 0 && !publicando && (
                    <button
                        type="button"
                        onClick={() => {
                            setFila([]);
                            setResumoNotificacao(null);
                        }}
                        className="ml-auto text-xs text-texto-suave underline hover:text-texto-principal"
                    >
                        Limpar fila
                    </button>
                )}
            </div>

            {/* Barra de progresso */}
            {total > 0 && (
                <div className="rounded-xl border border-borda-sutil bg-superficie p-4">
                    <div className="flex items-center justify-between text-xs text-texto-secundario">
                        <span>
                            Progresso: {concluidos}/{total} ({percentual}%)
                        </span>
                        <span>
                            {publicados} publicados • {duplicados} pulados • {erros} erros
                        </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-superficie-elevada">
                        <div
                            className="h-full bg-marca transition-all duration-300"
                            style={{ width: `${percentual}%` }}
                        />
                    </div>
                    {resumoNotificacao && (
                        <p className="mt-2 text-xs text-texto-principal">
                            {resumoNotificacao}
                        </p>
                    )}
                </div>
            )}

            {/* Lista da fila */}
            {fila.length > 0 && (
                <div className="space-y-2.5">
                    {fila.map((item) => (
                        <div
                            key={item.idLocal}
                            className="flex flex-col gap-3 rounded-xl border border-borda-sutil bg-superficie p-3.5 sm:flex-row sm:items-center"
                        >
                            <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-3">
                                <input
                                    type="text"
                                    placeholder="Nº (ex: 1 ou 10.5)"
                                    value={item.numero}
                                    disabled={publicando || item.status === "publicado"}
                                    onChange={(e) =>
                                        atualizarItem(item.idLocal, { numero: e.target.value })
                                    }
                                    className="rounded-lg border border-borda-sutil bg-fundo px-3 py-1.5 text-sm text-texto-principal"
                                />
                                <input
                                    type="text"
                                    placeholder="Título opcional"
                                    value={item.titulo}
                                    disabled={publicando || item.status === "publicado"}
                                    onChange={(e) =>
                                        atualizarItem(item.idLocal, { titulo: e.target.value })
                                    }
                                    className="rounded-lg border border-borda-sutil bg-fundo px-3 py-1.5 text-sm text-texto-principal sm:col-span-2"
                                />
                            </div>

                            <div className="flex items-center gap-3 text-xs">
                                {item.origem === "Manual" ? (
                                    <label className="cursor-pointer rounded-md border border-borda-sutil px-2.5 py-1 text-texto-secundario hover:text-texto-principal">
                                        {item.arquivos.length > 0
                                            ? `${item.arquivos.length} págs.`
                                            : "Escolher imagens"}
                                        <input
                                            type="file"
                                            multiple
                                            accept="image/png,image/jpeg,image/webp"
                                            disabled={publicando || item.status === "publicado"}
                                            onChange={(e) =>
                                                aoSelecionarArquivosManuais(item.idLocal, e)
                                            }
                                            className="hidden"
                                        />
                                    </label>
                                ) : (
                                    <span className="text-texto-suave">
                                        {item.origem} ({item.arquivos.length} págs.)
                                    </span>
                                )}

                                <span
                                    className={
                                        item.status === "publicado"
                                            ? "font-medium text-emerald-500"
                                            : item.status === "duplicado"
                                                ? "font-medium text-amber-500"
                                                : item.status === "erro"
                                                    ? "font-medium text-red-500"
                                                    : "text-texto-suave"
                                    }
                                >
                                    {item.mensagem ??
                                        (item.status === "aguardando" ? "Aguardando" : item.status)}
                                </span>

                                {!publicando && item.status !== "publicado" && (
                                    <button
                                        type="button"
                                        onClick={() => removerItem(item.idLocal)}
                                        className="text-texto-suave hover:text-red-500"
                                    >
                                        ✕
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Botões de disparo */}
            {fila.length > 0 && (
                <div className="flex flex-wrap items-center gap-3">
                    {!publicando ? (
                        <>
                            <button
                                type="button"
                                onClick={() => iniciarPublicacao(false)}
                                className="rounded-lg bg-marca px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
                            >
                                Iniciar publicação ({fila.filter((i) => i.status === "aguardando" || i.status === "erro").length})
                            </button>
                            {erros > 0 && (
                                <button
                                    type="button"
                                    onClick={() => iniciarPublicacao(true)}
                                    className="rounded-lg border border-borda-sutil px-4 py-2.5 text-sm font-medium text-texto-principal hover:bg-superficie-elevada"
                                >
                                    Tentar novamente ({erros} com erro)
                                </button>
                            )}
                            {publicados > 0 && obraId && (
                                <Link
                                    href={`/obras/${obraId}`}
                                    className="ml-auto text-sm font-medium text-marca underline"
                                >
                                    Ver obra publicada →
                                </Link>
                            )}
                        </>
                    ) : (
                        <button
                            type="button"
                            onClick={() => {
                                pararRef.current = true;
                            }}
                            className="rounded-lg border border-red-500/40 px-4 py-2.5 text-sm font-medium text-red-500 hover:bg-red-500/10"
                        >
                            Interromper após capítulo atual
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}