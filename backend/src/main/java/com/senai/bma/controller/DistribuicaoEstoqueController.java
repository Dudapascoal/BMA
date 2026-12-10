package com.senai.bma.controller;

import com.senai.bma.repository.EstoqueIndustrialRepository;
import com.senai.bma.repository.EstoqueFiltros;
import java.time.LocalDateTime;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequestMapping("/api/estoque")
public class DistribuicaoEstoqueController {
    private final EstoqueIndustrialRepository repository;
    public DistribuicaoEstoqueController(EstoqueIndustrialRepository repository) {
        this.repository = repository;
    }
    public record DistribuicaoDTO(long registros, double valorEstoque, Double mediaDias,
            List<Long> faixas, Map<String, Double> categorias, Map<String, Long> classificacoes) {}

    @GetMapping({"/distribuicao", "/distribuicao/por-ano"})
    public DistribuicaoDTO distribuicao(
            @RequestParam(required = false) Integer ano,
            @RequestParam(required = false) String categoria,
            @RequestParam(required = false) String giro,
            @RequestParam(required = false) Integer dias,
            @RequestParam(defaultValue = "true") boolean detalhes) {
        LocalDateTime inicio = ano == null ? null : EstoqueFiltros.inicioAno(ano);
        LocalDateTime fim = inicio == null ? null : inicio.plusYears(1);
        Map<String, Double> categorias = new LinkedHashMap<>();
        long registros = 0;
        double valor = 0;
        double somaDias = 0;
        long registrosComDias = 0;
        for (Object[] row : repository.distribuicaoCategorias(categoria, giro, dias, inicio, fim)) {
            String label = row[0] == null || (ano != null && "".equals(row[0])) ? "Sem categoria" : row[0].toString();
            double total = ((Number) row[1]).doubleValue();
            categorias.merge(label, total, Double::sum);
            valor += total;
            registros += ((Number) row[2]).longValue();
            somaDias += ((Number) row[3]).doubleValue();
            registrosComDias += ((Number) row[4]).longValue();
        }
        if (!detalhes) {
            return new DistribuicaoDTO(registros, valor,
                    registrosComDias == 0 ? null : somaDias / registrosComDias,
                    List.of(), categorias, Map.of());
        }
        Map<String, Long> classificacoes = new LinkedHashMap<>();
        for (Object[] row : repository.distribuicaoClassificacoes(categoria, giro, dias, inicio, fim)) {
            classificacoes.merge(row[0] == null || (ano != null && "".equals(row[0])) ? "Sem classificação" : row[0].toString(),
                    ((Number) row[1]).longValue(), Long::sum);
        }
        Object[] faixa = repository.distribuicaoFaixas(categoria, giro, dias, inicio, fim).get(0);
        List<Long> faixas = new ArrayList<>();
        for (int index = 0; index < 5; index++)
            faixas.add(faixa[index] == null ? 0 : ((Number) faixa[index]).longValue());
        return new DistribuicaoDTO(registros, valor,
                faixa[5] == null ? null : ((Number) faixa[5]).doubleValue(),
                faixas, categorias, classificacoes);
    }
}

