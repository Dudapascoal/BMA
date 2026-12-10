
package com.senai.bma.dto;

import java.util.List;

public record MaterialCriticoDTO(
        Long idRegistro,
        String categoriaMaterial,
        String classificacaoGiro,
        Integer diasSemMovimento,
        java.math.BigDecimal nivelObsolescenciaPct,
        List<String> motivos
) {
}
