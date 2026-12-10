package com.senai.bma.controller;

import com.senai.bma.model.RecursoBma;
import com.senai.bma.repository.RecursoBmaRepository;
import com.senai.bma.repository.EstoqueIndustrialRepository;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;

import java.time.LocalDate;
import java.util.*;

@RestController
@RequestMapping("/api")
public class RecursoBmaController {
    private final RecursoBmaRepository repository;
    private final EstoqueIndustrialRepository estoque;
    private final ObjectMapper mapper;

    public RecursoBmaController(RecursoBmaRepository repository,
            EstoqueIndustrialRepository estoque, ObjectMapper mapper) {
        this.repository = repository;
        this.estoque = estoque;
        this.mapper = mapper;
    }

    public record ConteudoDTO(Long versao, Map<String, Object> dados) {}
    public record RespostaDTO(String id, Long versao, String atualizadoEm, Map<String, Object> dados) {}

    @SuppressWarnings("unchecked")
    private RespostaDTO resposta(RecursoBma recurso) {
        return new RespostaDTO(
                recurso.getId(), recurso.getVersao(),
                recurso.getAtualizadoEm() == null ? null : recurso.getAtualizadoEm().toString(),
                mapper.readValue(recurso.getConteudo(), Map.class));
    }

    private void exigirTexto(Map<String, Object> dados, String chave, int maximo) {
        Object valor = dados.get(chave);
        if (!(valor instanceof String texto) || texto.isBlank() || texto.length() > maximo) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Confira o campo " + chave + ".");
        }
    }

    private RespostaDTO salvar(String id, String tipo, ConteudoDTO corpo) {
        String json = mapper.writeValueAsString(corpo.dados());
        RecursoBma recurso = repository.findById(id).orElse(null);
        if (recurso != null && recurso.getConteudo().equals(json)) return resposta(recurso);
        if (recurso != null && !Objects.equals(recurso.getVersao(), corpo.versao())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Este registro foi atualizado por outra pessoa. Atualize a página e tente novamente.");
        }
        if (recurso == null && corpo.versao() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "O registro original não está disponível.");
        }
        if (recurso == null) recurso = new RecursoBma(id, tipo);
        recurso.setConteudo(json);
        return resposta(repository.saveAndFlush(recurso));
    }

    @GetMapping("/planos")
    public List<RespostaDTO> planos() {
        return repository.findByTipoOrderByAtualizadoEmDesc("plano").stream().map(this::resposta).toList();
    }

    @PutMapping("/planos/{id}")
    @Transactional
    public RespostaDTO salvarPlano(@PathVariable UUID id, @RequestBody ConteudoDTO corpo) {
        Map<String, Object> dados = corpo.dados();
        if (dados == null || !Set.of("registroId", "material", "descricao", "responsavel", "prazo", "status", "categoria", "unidade").containsAll(dados.keySet())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Plano inválido.");
        }
        exigirTexto(dados, "material", 150);
        exigirTexto(dados, "descricao", 500);
        exigirTexto(dados, "responsavel", 150);
        exigirTexto(dados, "prazo", 10);
        try { LocalDate.parse((String) dados.get("prazo")); }
        catch (RuntimeException e) { throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe um prazo válido."); }
        if (!Set.of("Pendente", "Em andamento", "Concluído").contains(String.valueOf(dados.get("status")))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Status inválido.");
        }
        Object registro = dados.get("registroId");
        if (registro != null && (!(registro instanceof Number numero) || !estoque.existsById(numero.longValue()))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Material não encontrado.");
        }
        return salvar("plano:" + id, "plano", corpo);
    }

    @GetMapping("/configuracoes")
    public RespostaDTO configuracoes() {
        return repository.findById("configuracoes:geral").map(this::resposta)
                .orElse(new RespostaDTO("configuracoes:geral", null, null, Map.of()));
    }

    @PutMapping("/configuracoes")
    @Transactional
    public RespostaDTO salvarConfiguracoes(@RequestBody ConteudoDTO corpo) {
        Map<String, Object> dados = corpo.dados();
        Set<String> chaves = Set.of("nomeEmpresa", "cnpj", "fuso", "idioma", "moeda", "formatoData",
                "unidade", "limiteBaixo", "confirmarExclusao", "atualizarIndicadores", "notificarCriticos");
        if (dados == null || !chaves.containsAll(dados.keySet())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Configurações inválidas.");
        }
        exigirTexto(dados, "nomeEmpresa", 150);
        for (String chave : List.of("fuso", "idioma", "moeda", "formatoData", "unidade")) exigirTexto(dados, chave, 100);
        Object limite = dados.get("limiteBaixo");
        if (!(limite instanceof Number numero) || numero.doubleValue() < 0 || numero.doubleValue() > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Informe um percentual entre 0 e 100.");
        }
        for (String chave : List.of("confirmarExclusao", "atualizarIndicadores", "notificarCriticos")) {
            if (!(dados.get(chave) instanceof Boolean)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Confira as preferências.");
            }
        }
        return salvar("configuracoes:geral", "configuracao", corpo);
    }
}

