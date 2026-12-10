package com.senai.bma.repository;

import com.senai.bma.model.RecursoBma;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface RecursoBmaRepository extends JpaRepository<RecursoBma, String> {
    List<RecursoBma> findByTipoOrderByAtualizadoEmDesc(String tipo);
}

