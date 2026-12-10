package com.senai.bma.repository;

import com.senai.bma.model.EstoqueIndustrial;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public final class EstoqueFiltros {
    private EstoqueFiltros() {}

    public static LocalDateTime inicioAno(int ano) {
        return LocalDateTime.of(ano, 1, 1, 0, 0);
    }

    public static Specification<EstoqueIndustrial> doAno(Integer ano) {
        if (ano == null) return (root, query, builder) -> builder.conjunction();
        LocalDateTime inicio = inicioAno(ano);
        return (root, query, builder) -> builder.and(
                builder.greaterThanOrEqualTo(root.get("dataHora"), inicio),
                builder.lessThan(root.get("dataHora"), inicio.plusYears(1)));
    }

    public static Specification<EstoqueIndustrial> consultar(
            String categoria, String giro, Integer dias, boolean criticos) {
        return (root, query, builder) -> {
            List<Predicate> filtros = new ArrayList<>();
            if (categoria != null && !categoria.isBlank()) {
                filtros.add(builder.equal(
                        builder.lower(root.get("categoriaMaterial")),
                        categoria.trim().toLowerCase(Locale.ROOT)));
            }
            if (giro != null && !giro.isBlank()) {
                filtros.add(builder.equal(
                        builder.lower(root.get("classificacaoGiro")),
                        giro.trim().toLowerCase(Locale.ROOT)));
            }
            if (dias != null) {
                filtros.add(builder.greaterThanOrEqualTo(
                        root.get("diasSemMovimento"), dias));
            }
            if (criticos) {
                filtros.add(builder.or(
                        builder.equal(builder.lower(root.get("classificacaoGiro")), "slow_moving"),
                        builder.greaterThanOrEqualTo(root.get("diasSemMovimento"), 90),
                        builder.greaterThanOrEqualTo(root.get("nivelObsolescenciaPct"), new java.math.BigDecimal("50"))
                ));
            }
            return builder.and(filtros.toArray(Predicate[]::new));
        };
    }
}

