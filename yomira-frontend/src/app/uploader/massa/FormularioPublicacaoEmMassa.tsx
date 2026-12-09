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
    progresso: number;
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

function enviarCapituloComProgresso(
    formData: FormData,
    aoProgredir: (percentual: number) => void,
): Promise<ResultadoItemLote> {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/uploader");

        xhr.upload.onprogress = (evento) => {
            if (evento.lengthComputable && evento.total > 0) {
                const pct = Math.round((evento.loaded / evento.total) * 100);
                aoProgredir(Math.min(99, pct));
            }
        };

        xhr.onload = () => {
            try {
                resolve(JSON.parse(xhr.responseText) as ResultadoItemLote);
            } catch {
                reject(new Error("Resposta inválida do servidor."));
            }
        };

        xhr.onerror = () => reject(new Error("Falha de conexão."));
        xhr.send(formData);
    });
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
    const obraSelecionada = obras.find((o) => o.id === obraId);
    const [editandoId, setEditandoId] = useState<string | null>(null);
    const [busca, setBusca] = useState("");
    const [ordemCrescente, setOrdemCrescente] = useState(true);
    const pendentes = fila.filter(
        (i) => i.status === "aguardando" || i.status === "erro",
    ).length;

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
                    const resultado = await enviarCapituloComProgresso(formData, (pct) =>
                        atualizarItem(item.idLocal, { progresso: pct }),
                    );

                    atualizarItem(item.idLocal, {
                        status: resultado.status,
                        mensagem: resultado.mensagem,
                        progresso: resultado.status === "publicado" ? 100 : item.progresso,
                    });

                    if (resultado.status === "publicado") {
                        const numero = Number(item.numero.trim());
                        if (!Number.isNaN(numero)) {
                            numerosPublicados.push(numero);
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

    const termo = busca.trim().toLowerCase();
    const filaVisivel = fila
        .filter((item) => {
            if (!termo) return true;
            return (
                item.numero.toLowerCase().includes(termo) ||
                item.titulo.toLowerCase().includes(termo) ||
                item.origem.toLowerCase().includes(termo)
            );
        })
        .sort((a, b) => {
            const cmp = ordenarNatural(a.numero || a.origem, b.numero || b.origem);
            return ordemCrescente ? cmp : -cmp;
        });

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
                {/* Botões de disparo */}
                {fila.length > 0 && !publicando && (
                    <>
                        <button
                            type="button"
                            onClick={() => iniciarPublicacao(false)}
                            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-500"
                        >
                            Iniciar publicação ({pendentes})
                        </button>
                        {erros > 0 && (
                            <button
                                type="button"
                                onClick={() => iniciarPublicacao(true)}
                                className="rounded-lg border border-borda-sutil bg-superficie px-4 py-2 text-sm font-medium text-texto-principal transition hover:bg-superficie-elevada"
                            >
                                Tentar novamente ({erros})
                            </button>
                        )}
                    </>
                )}
                {publicando && (
                    <button
                        type="button"
                        onClick={() => {
                            pararRef.current = true;
                        }}
                        className="rounded-lg border border-red-500/50 bg-red-500/10 px-4 py-2 text-sm font-medium text-red-400 transition hover:bg-red-500/20"
                    >
                        Parar publicação
                    </button>
                )}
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


            {/* Grade de capítulos lado a lado */}
            {fila.length > 0 && (
                <div className="space-y-3">
                    {/* Barra de busca + ordenação */}
                    <div className="flex items-center gap-2">
                        <input
                            type="search"
                            value={busca}
                            onChange={(e) => setBusca(e.target.value)}
                            placeholder="Pesquisar capítulo por número ou título..."
                            className="w-full rounded-full border border-borda-sutil bg-superficie px-4 py-2 text-sm text-texto-principal placeholder:text-texto-suave focus:border-marca focus:outline-none"
                        />
                        <button
                            type="button"
                            onClick={() => setOrdemCrescente((v) => !v)}
                            title={ordemCrescente ? "Ordem crescente (clique para inverter)" : "Ordem decrescente (clique para inverter)"}
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-borda-sutil bg-superficie text-sm text-texto-principal transition hover:bg-superficie-elevada"
                        >
                            {ordemCrescente ? "↑↓" : "↓↑"}
                        </button>
                    </div>

                    {/* Container com Scroll Interno */}
                    <div className="max-h-[620px] overflow-y-auto pr-2">
                        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                            {filaVisivel.map((item) => {
                        const editavel = !publicando && item.status !== "publicado";
                        const estaEditando = editandoId === item.idLocal;

                        return (
                            <div
                                key={item.idLocal}
                                className="flex flex-col overflow-hidden rounded-2xl border border-borda-sutil bg-superficie"
                            >
                                {/* Área visual do card (estilo capa) */}
                                <div className="relative aspect-[3/4] w-full overflow-hidden bg-superficie-elevada">
                                    {obraSelecionada?.urlCapa && (
                                        <img
                                            src={obraSelecionada.urlCapa}
                                            alt={obraSelecionada.titulo}
                                            className="h-full w-full object-cover opacity-80"
                                        />
                                    )}
                                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/40" />

                                    {/* Canto superior esquerdo: status / progresso */}
                                    <span
                                        className={`absolute left-2.5 top-2.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm ${item.status === "publicado"
                                            ? "bg-emerald-500/80 text-white"
                                            : item.status === "enviando"
                                                ? "bg-marca/90 text-white"
                                                : item.status === "duplicado"
                                                    ? "bg-amber-500/80 text-black"
                                                    : item.status === "erro"
                                                        ? "bg-red-500/85 text-white"
                                                        : "bg-black/60 text-zinc-200"
                                            }`}
                                    >
                                        {item.status === "enviando"
                                            ? `${item.progresso}%`
                                            : item.status === "publicado"
                                                ? "100% ✓"
                                                : item.status === "duplicado"
                                                    ? "Pulado"
                                                    : item.status === "erro"
                                                        ? "Erro"
                                                        : "Aguardando"}
                                    </span>

                                    {/* Canto superior direito: remover */}
                                    {editavel && (
                                        <button
                                            type="button"
                                            onClick={() => removerItem(item.idLocal)}
                                            title="Remover capítulo da fila"
                                            className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-xs text-zinc-200 backdrop-blur-sm transition hover:bg-red-500/80 hover:text-white"
                                        >
                                            ✕
                                        </button>
                                    )}

                                    {/* Canto inferior esquerdo: número do capítulo */}
                                    <span className="absolute bottom-2.5 left-2.5 rounded-full bg-black/75 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                                        Cap. {item.numero || "?"}
                                    </span>

                                    {/* Canto inferior direito: ícone de lápis para editar título */}
                                    {editavel && (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setEditandoId(estaEditando ? null : item.idLocal)
                                            }
                                            title="Editar título e número"
                                            className="absolute bottom-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/75 text-zinc-100 backdrop-blur-sm transition hover:bg-marca"
                                        >
                                            <svg
                                                xmlns="http://www.w3.org/2000/svg"
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="2"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                className="h-4 w-4"
                                            >
                                                <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                                                <path d="m15 5 4 4" />
                                            </svg>
                                        </button>
                                    )}
                                </div>

                                {/* Barra fina de progresso individual */}
                                <div className="h-1 w-full bg-superficie-elevada">
                                    <div
                                        className={`h-full transition-all duration-200 ${item.status === "erro"
                                            ? "bg-red-500"
                                            : item.status === "publicado"
                                                ? "bg-emerald-500"
                                                : "bg-marca"
                                            }`}
                                        style={{ width: `${item.progresso}%` }}
                                    />
                                </div>

                                {/* Rodapé do card */}
                                <div className="flex flex-1 flex-col gap-1.5 p-3">
                                    {estaEditando ? (
                                        <div className="space-y-1.5">
                                            <input
                                                type="text"
                                                placeholder="Nº (ex: 10.5)"
                                                value={item.numero}
                                                onChange={(e) =>
                                                    atualizarItem(item.idLocal, {
                                                        numero: e.target.value,
                                                    })
                                                }
                                                className="w-full rounded-md border border-borda-sutil bg-fundo px-2 py-1 text-xs text-texto-principal"
                                            />
                                            <input
                                                type="text"
                                                placeholder="Título opcional"
                                                value={item.titulo}
                                                onChange={(e) =>
                                                    atualizarItem(item.idLocal, {
                                                        titulo: e.target.value,
                                                    })
                                                }
                                                className="w-full rounded-md border border-borda-sutil bg-fundo px-2 py-1 text-xs text-texto-principal"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setEditandoId(null)}
                                                className="w-full rounded-md bg-marca py-1 text-xs font-medium text-white"
                                            >
                                                OK
                                            </button>
                                        </div>
                                    ) : (
                                        <>
                                            <p
                                                className="truncate text-xs font-medium text-texto-principal"
                                                title={item.titulo || item.origem}
                                            >
                                                {item.titulo || item.origem}
                                            </p>
                                            {item.origem === "Manual" ? (
                                                <label className="cursor-pointer text-[11px] text-acento-ciano hover:underline">
                                                    {item.arquivos.length > 0
                                                        ? `${item.arquivos.length} págs.`
                                                        : "Escolher imagens"}
                                                    <input
                                                        type="file"
                                                        multiple
                                                        accept="image/png,image/jpeg,image/webp"
                                                        disabled={!editavel}
                                                        onChange={(e) =>
                                                            aoSelecionarArquivosManuais(item.idLocal, e)
                                                        }
                                                        className="hidden"
                                                    />
                                                </label>
                                            ) : (
                                                <p className="text-[11px] text-texto-suave">
                                                    {item.arquivos.length} págs.
                                                </p>
                                            )}
                                            {item.status === "erro" && item.mensagem && (
                                                <p className="line-clamp-2 text-[11px] text-red-400">
                                                    {item.mensagem}
                                                </p>
                                            )}
                                        </>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                        </div>
                    </div>
                </div>
            )}


        </div>
    );
}