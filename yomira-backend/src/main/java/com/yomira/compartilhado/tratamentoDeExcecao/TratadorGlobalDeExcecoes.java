package com.yomira.compartilhado.tratamentoDeExcecao;

// import do spring

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import org.springframework.orm.ObjectOptimisticLockingFailureException;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

//import do java
import java.time.Instant;
import java.util.Map;
import java.util.stream.Collectors;

@RestControllerAdvice
public class TratadorGlobalDeExcecoes {
    private static final Logger log = LoggerFactory.getLogger(TratadorGlobalDeExcecoes.class);

    // 1. Recurso não Encontrado -> erro 404
    @ExceptionHandler(RecursoNaoEncontradoExcecao.class)
    public ProblemDetail tratadorDeRecursoNaoEncontrado(RecursoNaoEncontradoExcecao ex) {
        ProblemDetail problema = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, ex.getMessage());
        problema.setTitle("Acho que isso (ainda) não temos");
        problema.setProperty("timestamp", Instant.now());
        return problema;
    }

    // 2. Erro de Validação de entrada (@Valid) -> HTTP 400
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ProblemDetail tratarErroDeValidacao(MethodArgumentNotValidException ex) {
        Map<String, String> errosPorCampo = ex.getBindingResult()
                .getFieldErrors()
                .stream()
                .collect(Collectors.toMap(
                        FieldError::getField,
                        erro -> erro.getDefaultMessage() != null ? erro.getDefaultMessage() : "Valor inválido",
                        (mensagem1, mensagem2) -> mensagem1));
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST,
                "Um ou mais campos estão inválidos. Verifique os dados enviados.");
        problem.setTitle("Dados de entrada inválidos");
        problem.setProperty("timestamp", Instant.now());
        problem.setProperty("campos", errosPorCampo);
        return problem;
    }

    // 3. Violação de regra de negocio -> http 422
    @ExceptionHandler(RegraDeNegocioExcecao.class)
    public ProblemDetail tratarRegraDeNegocio(RegraDeNegocioExcecao ex) {
        ProblemDetail problema = ProblemDetail.forStatusAndDetail(HttpStatus.UNPROCESSABLE_ENTITY, ex.getMessage());
        problema.setTitle("Isso que tentou fazer é Proibido");
        problema.setProperty("timestamp", Instant.now());
        return problema;
    }

    // 4. Fallback de segurança para qualquer erro -> http 500
    @ExceptionHandler(Exception.class)
    public ProblemDetail tratarErroInesperado(Exception ex) {
        // Loga o erro real no servidor para o dev investigar
        log.error("algo inesperado aconteceu", ex);

        // NUNCA, JAMAIS expõe stack trace ou mensagens

        ProblemDetail problema = ProblemDetail.forStatusAndDetail(HttpStatus.INTERNAL_SERVER_ERROR,
                "Ocorreu algo que não esperamos, volte mais tarde (desculpa eu)");
        problema.setTitle("Erro interno no Servidor");
        problema.setProperty("timestamp", Instant.now());
        return problema;
    }

    // 5. Falha de autenticação (Login invalido ou token ausente/expirado) -> HTTP
    // 401
    @ExceptionHandler(CredenciaisInvalidasExcecao.class)
    public ProblemDetail tratarCredenciaisInvalidas(CredenciaisInvalidasExcecao ex) {
        ProblemDetail problema = ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, ex.getMessage());
        problema.setTitle("Falha de Autenticação");
        problema.setProperty("timestamp", Instant.now());
        return problema;
    }

    // 6. Conflito de Integridade / Concorrencia no banco (UNIQUE / CHECK) -> HTTP
    // 409
    @ExceptionHandler({ DataIntegrityViolationException.class,
            ObjectOptimisticLockingFailureException.class,
    })

    public ProblemDetail tratadorConflitoIntegridade(Exception ex) {
        ProblemDetail problema = ProblemDetail.forStatusAndDetail(
                HttpStatus.CONFLICT,
                "A operação entrou em conflito com um registro já existente ou modificado simultaneamente");
        problema.setTitle("CONFLITO DE DADOS!!!");
        problema.setProperty("timestamp", Instant.now());
        return problema;
    }

    // 7. JSON malformado, Enum invalido ou UUID inválido na URL -> HTTP 400
    @ExceptionHandler({ HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class,
            HandlerMethodValidationException.class })
    public ProblemDetail tratarRequisicaoMalFormada(Exception ex) {
        ProblemDetail problema = ProblemDetail.forStatusAndDetail(
                HttpStatus.BAD_REQUEST,
                "O formato da requisição ou dos parametros informados é invalido");
        problema.setTitle("Requisição Invalida");
        problema.setProperty("timestamp", Instant.now());
        return problema;
    }

    // 8. Upload excedendo o limite máximo permitido -> HTTP 413
    @ExceptionHandler(MaxUploadSizeExceededException.class)

    public ProblemDetail tratarUploadAcimaDoLimite(
            MaxUploadSizeExceededException ex) {
        ProblemDetail problema = ProblemDetail.forStatusAndDetail(
                HttpStatus.PAYLOAD_TOO_LARGE,
                "O arquivo é muito grando");
        problema.setTitle("Arquivo grande demais");
        problema.setProperty("timestamp", Instant.now());
        return problema;
    }
}
