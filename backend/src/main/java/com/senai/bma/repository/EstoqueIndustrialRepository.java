
package com.senai.bma.repository;

import com.senai.bma.model.EstoqueIndustrial;
import java.time.LocalDateTime;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;

public interface EstoqueIndustrialRepository
        extends JpaRepository<EstoqueIndustrial, Long>, JpaSpecificationExecutor<EstoqueIndustrial> {

    java.util.List<EstoqueIndustrial> findTop5ByDataHoraIsNotNullAndEntradas30dGreaterThanOrderByDataHoraDescIdRegistroDesc(
            Integer entradasMinimas);

    Page<EstoqueIndustrial> findByDataHoraGreaterThanEqualAndDataHoraLessThan(
            java.time.LocalDateTime inicio, java.time.LocalDateTime fim, Pageable pageable);

    java.util.stream.Stream<EstoqueIndustrial> streamByDataHoraGreaterThanEqualAndDataHoraLessThanOrderByIdRegistro(
            java.time.LocalDateTime inicio, java.time.LocalDateTime fim);

    @Query("SELECT DISTINCT e.categoriaMaterial FROM EstoqueIndustrial e WHERE e.categoriaMaterial IS NOT NULL ORDER BY e.categoriaMaterial")
    java.util.List<String> listarCategorias();

    @Query("SELECT DISTINCT e.classificacaoGiro FROM EstoqueIndustrial e WHERE e.classificacaoGiro IS NOT NULL ORDER BY e.classificacaoGiro")
    java.util.List<String> listarClassificacoes();

    Page<EstoqueIndustrial> findByCategoriaMaterialIgnoreCase(
            String categoriaMaterial,
            Pageable pageable
    );

    Page<EstoqueIndustrial> findByClassificacaoGiroIgnoreCase(
            String classificacaoGiro,
            Pageable pageable
    );

    Page<EstoqueIndustrial>
    findByCategoriaMaterialIgnoreCaseAndClassificacaoGiroIgnoreCase(
            String categoriaMaterial,
            String classificacaoGiro,
            Pageable pageable
    );

    Page<EstoqueIndustrial> findByDiasSemMovimentoGreaterThanEqual(
            Integer dias,
            Pageable pageable
    );

    @Query("""
        SELECT e FROM EstoqueIndustrial e
        WHERE LOWER(e.classificacaoGiro) = 'slow_moving'
           OR e.diasSemMovimento >= 90
           OR e.nivelObsolescenciaPct >= 50
        """)
    Page<EstoqueIndustrial> listarCriticos(Pageable pageable);

    @Query("""
        SELECT
            COUNT(e),
            COALESCE(SUM(e.valorEstoqueRs), 0),
            COALESCE(SUM(
                CASE
                    WHEN LOWER(e.classificacaoGiro) = 'slow_moving'
                    THEN 1
                    ELSE 0
                END
            ), 0),
            COALESCE(AVG(e.nivelObsolescenciaPct), 0),
            COALESCE(SUM(CASE WHEN LOWER(e.classificacaoGiro) = 'slow_moving' THEN e.valorEstoqueRs ELSE 0 END), 0),
            COALESCE(AVG(CASE WHEN LOWER(e.classificacaoGiro) = 'slow_moving' THEN e.diasSemMovimento ELSE NULL END), 0)
        FROM EstoqueIndustrial e
        """)
    Object calcularIndicadoresResumo();

    @Query("""
        SELECT e.categoriaMaterial, COALESCE(SUM(e.valorEstoqueRs), 0), COUNT(e), COALESCE(SUM(e.diasSemMovimento), 0), COUNT(e.diasSemMovimento) FROM EstoqueIndustrial e WHERE (:categoria IS NULL OR :categoria = '' OR LOWER(e.categoriaMaterial) = LOWER(:categoria))
         AND (:giro IS NULL OR :giro = '' OR LOWER(e.classificacaoGiro) = LOWER(:giro))
         AND (:dias IS NULL OR e.diasSemMovimento >= :dias)
         AND (:inicio IS NULL OR e.dataHora >= :inicio)
         AND (:fim IS NULL OR e.dataHora < :fim)
         GROUP BY e.categoriaMaterial
        """)
    java.util.List<Object[]> distribuicaoCategorias(@org.springframework.data.repository.query.Param("categoria") String categoria,
        @org.springframework.data.repository.query.Param("giro") String giro,
        @org.springframework.data.repository.query.Param("dias") Integer dias,
        @org.springframework.data.repository.query.Param("inicio") LocalDateTime inicio,
        @org.springframework.data.repository.query.Param("fim") LocalDateTime fim);

    @Query("""
        SELECT e.classificacaoGiro, COUNT(e) FROM EstoqueIndustrial e WHERE (:categoria IS NULL OR :categoria = '' OR LOWER(e.categoriaMaterial) = LOWER(:categoria))
         AND (:giro IS NULL OR :giro = '' OR LOWER(e.classificacaoGiro) = LOWER(:giro))
         AND (:dias IS NULL OR e.diasSemMovimento >= :dias)
         AND (:inicio IS NULL OR e.dataHora >= :inicio)
         AND (:fim IS NULL OR e.dataHora < :fim)
         GROUP BY e.classificacaoGiro
        """)
    java.util.List<Object[]> distribuicaoClassificacoes(@org.springframework.data.repository.query.Param("categoria") String categoria,
        @org.springframework.data.repository.query.Param("giro") String giro,
        @org.springframework.data.repository.query.Param("dias") Integer dias,
        @org.springframework.data.repository.query.Param("inicio") LocalDateTime inicio,
        @org.springframework.data.repository.query.Param("fim") LocalDateTime fim);

    @Query("""
        SELECT SUM(CASE WHEN e.diasSemMovimento > 180 THEN 1 ELSE 0 END), SUM(CASE WHEN e.diasSemMovimento BETWEEN 121 AND 180 THEN 1 ELSE 0 END), SUM(CASE WHEN e.diasSemMovimento BETWEEN 61 AND 120 THEN 1 ELSE 0 END), SUM(CASE WHEN e.diasSemMovimento BETWEEN 31 AND 60 THEN 1 ELSE 0 END), SUM(CASE WHEN e.diasSemMovimento BETWEEN 0 AND 30 OR (:inicio IS NOT NULL AND e.diasSemMovimento < 0) THEN 1 ELSE 0 END), AVG(e.diasSemMovimento) FROM EstoqueIndustrial e WHERE (:categoria IS NULL OR :categoria = '' OR LOWER(e.categoriaMaterial) = LOWER(:categoria))
         AND (:giro IS NULL OR :giro = '' OR LOWER(e.classificacaoGiro) = LOWER(:giro))
         AND (:dias IS NULL OR e.diasSemMovimento >= :dias)
         AND (:inicio IS NULL OR e.dataHora >= :inicio)
         AND (:fim IS NULL OR e.dataHora < :fim)
        
        """)
    java.util.List<Object[]> distribuicaoFaixas(@org.springframework.data.repository.query.Param("categoria") String categoria,
        @org.springframework.data.repository.query.Param("giro") String giro,
        @org.springframework.data.repository.query.Param("dias") Integer dias,
        @org.springframework.data.repository.query.Param("inicio") LocalDateTime inicio,
        @org.springframework.data.repository.query.Param("fim") LocalDateTime fim);
}
