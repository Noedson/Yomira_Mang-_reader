"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface PropriedadesPaginaCanvas {
    capituloId: string;
    ordem: number;
    aoEntrarEmFoco: (ordem: number) => void;
}

type EstadoCarregamento = "aguardando" | "carregando" | "pronta" | "erro";

export function PaginaCanvas({
    capituloId,
    ordem,
    aoEntrarEmFoco,
}: PropriedadesPaginaCanvas) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const jaIniciouBuscaRef = useRef(false);

    const [deveCarregar, setDeveCarregar] = useState(ordem <= 2);
    const [estado, setEstado] = useState<EstadoCarregamento>("aguardando");
    const [tentativa, setTentativa] = useState(0);

    // 1. Pré-carrega a página quando ela se aproxima ~900px da tela (protege banda e Rate Limit)
    useEffect(() => {
        if (deveCarregar) return;
        const elemento = containerRef.current;
        if (!elemento) return;

        const observadorPreCarga = new IntersectionObserver(
            (entradas) => {
                if (entradas.some((e) => e.isIntersecting)) {
                    setDeveCarregar(true);
                    observadorPreCarga.disconnect();
                }
            },
            { rootMargin: "900px 0px" },
        );

        observadorPreCarga.observe(elemento);
        return () => observadorPreCarga.disconnect();
    }, [deveCarregar]);

    // 2. Detecta quando esta página está no centro da tela do leitor
    useEffect(() => {
        const elemento = containerRef.current;
        if (!elemento) return;

        const observadorLeitura = new IntersectionObserver(
            (entradas) => {
                for (const entrada of entradas) {
                    if (entrada.isIntersecting) {
                        aoEntrarEmFoco(ordem);
                    }
                }
            },
            { rootMargin: "-45% 0px -45% 0px", threshold: 0 },
        );

        observadorLeitura.observe(elemento);
        return () => observadorLeitura.disconnect();
    }, [ordem, aoEntrarEmFoco]);

    // 3. Busca os bytes via Proxy BFF e desenha no <canvas>
    const carregarEDesenhar = useCallback(
        async (sinal: AbortSignal) => {
            setEstado("carregando");

            try {
                const resposta = await fetch(
                    `/api/leitura/capitulos/${encodeURIComponent(capituloId)}/paginas/${ordem}`,
                    {
                        signal: sinal,
                        cache: "no-store",
                    },
                );

                if (!resposta.ok) {
                    throw new Error(`Falha HTTP ${resposta.status}`);
                }

                const blob = await resposta.blob();
                const bitmap = await createImageBitmap(blob);

                try {
                    const canvas = canvasRef.current;
                    if (!canvas || sinal.aborted) return;

                    canvas.width = bitmap.width;
                    canvas.height = bitmap.height;

                    const contexto = canvas.getContext("2d", { alpha: false });
                    if (!contexto) {
                        throw new Error("Contexto 2D indisponível");
                    }

                    contexto.imageSmoothingEnabled = true;
                    contexto.imageSmoothingQuality = "high";
                    contexto.drawImage(bitmap, 0, 0);

                    setEstado("pronta");
                } finally {
                    bitmap.close();
                }
            } catch {
                if (!sinal.aborted) {
                    setEstado("erro");
                }
            }
        },
        [capituloId, ordem],
    );

    useEffect(() => {
        if (!deveCarregar) return;
        if (jaIniciouBuscaRef.current && tentativa === 0) return;

        jaIniciouBuscaRef.current = true;
        const controlador = new AbortController();
        void carregarEDesenhar(controlador.signal);

        return () => {
            controlador.abort();
            jaIniciouBuscaRef.current = false;
        };
    }, [deveCarregar, tentativa, carregarEDesenhar]);

    function tentarNovamente() {
        jaIniciouBuscaRef.current = false;
        setTentativa((atual) => atual + 1);
    }

    return (
        <div
            ref={containerRef}
            id={`pagina-${ordem}`}
            data-ordem={ordem}
            onContextMenu={(e) => e.preventDefault()}
            className="relative w-full select-none bg-leitor-fundo"
        >
            {estado !== "pronta" && (
                <div className="flex min-h-[65vh] w-full flex-col items-center justify-center border-y border-borda-sutil/40 bg-superficie/40 px-4 text-center">
                    {estado === "erro" ? (
                        <div className="space-y-3">
                            <p className="text-sm text-perigo">
                                Não foi possível carregar a página {ordem}.
                            </p>
                            <button
                                type="button"
                                onClick={tentarNovamente}
                                className="rounded-full border border-borda bg-superficie-elevada px-4 py-1.5 text-xs font-semibold text-texto-principal transition hover:border-marca"
                            >
                                Tentar novamente
                            </button>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            <div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-borda border-t-marca" />
                            <p className="text-xs tracking-widest uppercase text-texto-suave">
                                Página {ordem}
                            </p>
                        </div>
                    )}
                </div>
            )}

            <canvas
                ref={canvasRef}
                aria-label={`Página ${ordem}`}
                className={`block h-auto w-full ${estado === "pronta" ? "opacity-100" : "h-0 opacity-0"}`}
            />
        </div>
    );
}