
package com.senai.bma.service;

import com.senai.bma.repository.EstoqueIndustrialRepository;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;

@Service
public class EstoqueResumoService {

    private final EstoqueIndustrialRepository repository;

    public EstoqueResumoService(EstoqueIndustrialRepository repository) {
        this.repository = repository;
    }

    public Resumo gerarResumo() {

        Object retorno = repository.calcularIndicadoresResumo();

        Object[] resultado;

        if (retorno instanceof Object[][] matriz) {
            resultado = matriz[0];
        } else if (retorno instanceof Object[] vetor) {
            resultado = vetor;
        } else {
            throw new IllegalStateException(
                    "Formato inesperado no retorno do resumo."
            );
        }

        long totalRegistros =
                ((Number) resultado[0]).longValue();

        BigDecimal valorTotal =
                converterDecimal(resultado[1]);

        long totalSlowMoving =
                ((Number) resultado[2]).longValue();

        BigDecimal mediaObsolescencia =
                converterDecimal(resultado[3])
                        .setScale(2, RoundingMode.HALF_UP);

        return new Resumo(
                totalRegistros,
                valorTotal,
                totalSlowMoving,
                mediaObsolescencia,
                converterDecimal(resultado[4]),
                converterDecimal(resultado[5]).setScale(2, RoundingMode.HALF_UP)
        );
    }

    private BigDecimal converterDecimal(Object valor) {
        if (valor == null) {
            return BigDecimal.ZERO;
        }

        return new BigDecimal(valor.toString());
    }

    public record Resumo(
            long totalRegistros,
            BigDecimal valorTotalEstoque,
            long totalSlowMoving,
            BigDecimal mediaObsolescenciaPct,
            BigDecimal valorEstoqueParado,
            BigDecimal mediaDiasSlowMoving
    ) {}
}
