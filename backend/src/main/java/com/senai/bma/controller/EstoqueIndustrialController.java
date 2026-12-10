
package com.senai.bma.controller;

import com.senai.bma.model.EstoqueIndustrial;
import com.senai.bma.repository.EstoqueIndustrialRepository;
import com.senai.bma.repository.EstoqueFiltros;
import com.senai.bma.service.EstoqueResumoService;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.*;

import java.util.Optional;

@RestController
@RequestMapping("/api/estoque")
public class EstoqueIndustrialController {

    private final EstoqueIndustrialRepository repository;
    private final EstoqueResumoService resumoService;

    public EstoqueIndustrialController(
            EstoqueIndustrialRepository repository,
            EstoqueResumoService resumoService) {
        this.repository = repository;
        this.resumoService = resumoService;
    }

    @GetMapping({"", "/por-ano"})
    public Page<EstoqueIndustrial> listar(
            @RequestParam(required = false) Integer ano,
            @RequestParam(required = false) String categoria,
            @RequestParam(required = false) String giro,
            @RequestParam(required = false) Integer dias,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {

        int tamanho = Math.min(Math.max(size, 1), 500);

        Pageable pageable = PageRequest.of(
                Math.max(page, 0),
                tamanho,
                Sort.by("idRegistro")
        );

        return repository.findAll(
                EstoqueFiltros.consultar(categoria, giro, dias, false).and(EstoqueFiltros.doAno(ano)),
                pageable
        );
    }

    @GetMapping("/{id}")
    public Optional<EstoqueIndustrial> buscarPorId(
            @PathVariable Long id) {
        return repository.findById(id);
    }

    @GetMapping("/ultimas-entradas")
    public java.util.List<EstoqueIndustrial> ultimasEntradas() {
        return repository.findTop5ByDataHoraIsNotNullAndEntradas30dGreaterThanOrderByDataHoraDescIdRegistroDesc(0);
    }

    @GetMapping("/resumo")
    public EstoqueResumoService.Resumo resumo() {
        return resumoService.gerarResumo();
    }

    @GetMapping("/filtros")
    public java.util.Map<String, java.util.List<String>> filtros() {
        return java.util.Map.of(
                "categorias", repository.listarCategorias(),
                "classificacoes", repository.listarClassificacoes()
        );
    }

    @GetMapping("/criticos")
    public Page<EstoqueIndustrial> listarCriticos(
            @RequestParam(required = false) String categoria,
            @RequestParam(required = false) String giro,
            @RequestParam(required = false) Integer dias,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {

        int tamanho = Math.min(Math.max(size, 1), 200);

        Pageable pageable = PageRequest.of(
                Math.max(page, 0),
                tamanho,
                Sort.by("idRegistro")
        );

        return repository.findAll(
                EstoqueFiltros.consultar(categoria, giro, dias, true), pageable
        );
    }
}
