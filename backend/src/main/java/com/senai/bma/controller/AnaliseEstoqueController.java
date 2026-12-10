package com.senai.bma.controller;

import com.senai.bma.model.EstoqueIndustrial;
import com.senai.bma.repository.EstoqueIndustrialRepository;
import org.springframework.web.bind.annotation.*;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/estoque")
public class AnaliseEstoqueController {
    private final EstoqueIndustrialRepository repository;
    public AnaliseEstoqueController(EstoqueIndustrialRepository repository) { this.repository = repository; }

    public record MesDTO(int mes, double entradas, double saidas, double giro) {}
    public record ItemDTO(Long id, String nome, double valor, int dias) {}
    public record AnaliseDTO(int ano, int registros, Double giro, Double cobertura, Double ocupacao,
                             List<MesDTO> meses, Map<String, Double> categorias,
                             List<ItemDTO> topValor, List<ItemDTO> topDias) {}

    @GetMapping("/analise")
    @Transactional(readOnly = true)
    public AnaliseDTO analisar(@RequestParam(required = false) Integer ano,
                              @RequestParam(required = false) String giro) {
        int escolhido = ano == null ? LocalDateTime.now().getYear() : Math.max(1900, Math.min(2100, ano));
        var inicio = LocalDateTime.of(escolhido, 1, 1, 0, 0);
        var fim = inicio.plusYears(1);
        double[] entradas = new double[12], saidas = new double[12], estoques = new double[12];
        Map<String, Double> categorias = new LinkedHashMap<>();
        List<ItemDTO> topValor = new ArrayList<>(), topDias = new ArrayList<>();
        double totalSaidas = 0, totalEstoque = 0, ocupacao = 0;
        int contagem = 0, comOcupacao = 0;
        try (var registros = repository.streamByDataHoraGreaterThanEqualAndDataHoraLessThanOrderByIdRegistro(inicio, fim)) {
            var itens = registros.iterator();
            while (itens.hasNext()) {
                EstoqueIndustrial item = itens.next();
                if (giro != null && !giro.isBlank() && !giro.equalsIgnoreCase(item.getClassificacaoGiro())) continue;
                int mes = item.getDataHora().getMonthValue() - 1;
                double saida = item.getSaidas30d() == null ? 0 : item.getSaidas30d().doubleValue();
                double estoque = item.getEstoqueAtualUnid() == null ? 0 : item.getEstoqueAtualUnid().doubleValue();
                double valor = item.getValorEstoqueRs() == null ? 0 : item.getValorEstoqueRs().doubleValue();
                entradas[mes] += item.getEntradas30d() == null ? 0 : item.getEntradas30d();
                saidas[mes] += saida;
                estoques[mes] += estoque;
                totalSaidas += saida;
                totalEstoque += estoque;
                if (item.getOcupacaoEstoquePct() != null) {
                    ocupacao += item.getOcupacaoEstoquePct().doubleValue();
                    comOcupacao++;
                }
                categorias.merge(item.getCategoriaMaterial() == null ? "Sem categoria" : item.getCategoriaMaterial(), valor, Double::sum);
                ItemDTO dto = new ItemDTO(item.getIdRegistro(), "Registro " + item.getIdRegistro(), valor,
                        item.getDiasSemMovimento() == null ? 0 : item.getDiasSemMovimento());
                topValor.add(dto);
                topDias.add(dto);
                topValor.sort(Comparator.comparingDouble(ItemDTO::valor).reversed());
                topDias.sort(Comparator.comparingInt(ItemDTO::dias).reversed());
                if (topValor.size() > 5) topValor.remove(5);
                if (topDias.size() > 5) topDias.remove(5);
                contagem++;
            }
        }
        List<MesDTO> meses = new ArrayList<>();
        for (int mes = 0; mes < 12; mes++) meses.add(new MesDTO(mes + 1, entradas[mes], saidas[mes], estoques[mes] > 0 ? saidas[mes] / estoques[mes] : 0));
        return new AnaliseDTO(escolhido, contagem,
                totalEstoque > 0 ? totalSaidas / totalEstoque : null,
                totalSaidas > 0 ? totalEstoque / (totalSaidas / 30) : null,
                comOcupacao > 0 ? ocupacao / comOcupacao : null,
                meses, categorias, topValor, topDias);
    }
}

