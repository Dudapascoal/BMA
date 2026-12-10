package com.senai.bma.controller;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.web.bind.annotation.*;
import org.springframework.http.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.Map;

@RestControllerAdvice
public class ApiExceptionHandler {
    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<?> resposta(ResponseStatusException erro) {
        return ResponseEntity.status(erro.getStatusCode()).body(Map.of("erro",
                erro.getReason() == null ? "Não foi possível concluir a operação." : erro.getReason()));
    }
    @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
    public ResponseEntity<?> concorrencia() {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("erro",
                "O registro foi alterado. Atualize a página antes de salvar novamente."));
    }
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<?> duplicidade() {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("erro",
                "Já existe um registro com esses dados. Atualize a consulta antes de tentar novamente."));
    }
}

