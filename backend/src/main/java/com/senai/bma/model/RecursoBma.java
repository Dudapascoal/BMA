package com.senai.bma.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "bma_recursos")
public class RecursoBma {
    @Id
    @Column(length = 100)
    private String id;
    @Column(nullable = false, length = 30)
    private String tipo;
    @Column(nullable = false, columnDefinition = "TEXT")
    private String conteudo;
    @Version
    private Long versao;
    @Column(nullable = false)
    private LocalDateTime atualizadoEm;

    protected RecursoBma() {}

    public RecursoBma(String id, String tipo) {
        this.id = id;
        this.tipo = tipo;
    }

    @PrePersist
    @PreUpdate
    public void atualizarData() { atualizadoEm = LocalDateTime.now(); }

    public String getId() { return id; }
    public String getTipo() { return tipo; }
    public String getConteudo() { return conteudo; }
    public void setConteudo(String conteudo) { this.conteudo = conteudo; }
    public Long getVersao() { return versao; }
    public LocalDateTime getAtualizadoEm() { return atualizadoEm; }
}

