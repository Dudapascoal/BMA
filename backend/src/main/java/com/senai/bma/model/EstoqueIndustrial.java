
package com.senai.bma.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "estoque_industrial_dados")
public class EstoqueIndustrial {

    @Id
    @Column(name = "id_registro")
    private Long idRegistro;

    @Column(name = "data_hora")
    private LocalDateTime dataHora;

    @Column(name = "categoria_material")
    private String categoriaMaterial;

    @Column(name = "turno")
    private String turno;

    @Column(name = "classificacao_giro")
    private String classificacaoGiro;

    @Column(name = "estoque_atual_unid")
    private BigDecimal estoqueAtualUnid;

    @Column(name = "entradas_30d")
    private Integer entradas30d;

    @Column(name = "saidas_30d")
    private BigDecimal saidas30d;

    @Column(name = "dias_sem_movimento")
    private Integer diasSemMovimento;

    @Column(name = "preco_unitario_rs")
    private BigDecimal precoUnitarioRs;

    @Column(name = "valor_estoque_rs")
    private BigDecimal valorEstoqueRs;

    @Column(name = "ocupacao_estoque_pct")
    private BigDecimal ocupacaoEstoquePct;

    @Column(name = "nivel_obsolescencia_pct")
    private BigDecimal nivelObsolescenciaPct;

    public EstoqueIndustrial() {
    }

    public Long getIdRegistro() {
        return idRegistro;
    }

    public LocalDateTime getDataHora() {
        return dataHora;
    }

    public String getCategoriaMaterial() {
        return categoriaMaterial;
    }

    public String getTurno() {
        return turno;
    }

    public String getClassificacaoGiro() {
        return classificacaoGiro;
    }

    public BigDecimal getEstoqueAtualUnid() {
        return estoqueAtualUnid;
    }

    public Integer getEntradas30d() {
        return entradas30d;
    }

    public BigDecimal getSaidas30d() {
        return saidas30d;
    }

    public Integer getDiasSemMovimento() {
        return diasSemMovimento;
    }

    public BigDecimal getPrecoUnitarioRs() {
        return precoUnitarioRs;
    }

    public BigDecimal getValorEstoqueRs() {
        return valorEstoqueRs;
    }

    public BigDecimal getOcupacaoEstoquePct() {
        return ocupacaoEstoquePct;
    }

    public BigDecimal getNivelObsolescenciaPct() {
        return nivelObsolescenciaPct;
    }
}
