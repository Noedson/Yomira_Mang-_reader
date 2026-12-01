export interface ProblemDetail {
    type?: string;
    title?: string;
    status: number;
    detail?: string;
    instance?: string;
    timestamp?: string;
    campos?: Readonly<Record<string, string>>;
}

export class ErroApiYomira extends Error {
    readonly status: number;
    readonly problema: ProblemDetail;

    constructor(problema: ProblemDetail) {
        const mensagem = problema.detail ?? problema.title ?? "Não foi possivel concluir a operação";
        super(mensagem);

        this.name = "ErroApiYomira";
        this.status = problema.status;
        this.problema = problema;
    }


}