import { FormularioCadastroObra } from "./FormularioCadastroObra";

export default function PaginaUploader() {
  return (
    <>
      <h1 className="font-editorial text-3xl font-semibold text-texto-principal">
        Cadastrar nova obra
      </h1>
      <div className="mt-6">
        <FormularioCadastroObra />
      </div>
    </>
  );
}