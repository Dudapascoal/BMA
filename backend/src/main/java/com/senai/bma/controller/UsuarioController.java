
package com.senai.bma.controller;

import com.senai.bma.dto.CadastroUsuarioDTO;
import com.senai.bma.dto.LoginUsuarioDTO;
import com.senai.bma.dto.RespostaLoginDTO;
import com.senai.bma.dto.UsuarioResumoDTO;
import com.senai.bma.repository.UsuarioRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import com.senai.bma.model.Usuario;
import com.senai.bma.security.JwtService;
import com.senai.bma.service.UsuarioService;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.security.Principal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/usuarios")
public class UsuarioController {

    private final UsuarioService usuarioService;
    private final JwtService jwtService;
    private final UsuarioRepository usuarioRepository;

    public UsuarioController(
            UsuarioService usuarioService,
            JwtService jwtService,
            UsuarioRepository usuarioRepository) {
        this.usuarioService = usuarioService;
        this.jwtService = jwtService;
        this.usuarioRepository = usuarioRepository;
    }

    @GetMapping
    public Page<UsuarioResumoDTO> listar(
            @RequestParam(required = false) String busca,
            @RequestParam(required = false) String cargo,
            @RequestParam(required = false) Boolean ativo,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        org.springframework.data.jpa.domain.Specification<Usuario> filtro = (root, query, builder) -> {
            java.util.List<jakarta.persistence.criteria.Predicate> campos = new java.util.ArrayList<>();
            if (cargo != null && !cargo.isBlank()) campos.add(builder.equal(root.get("cargo"), cargo));
            if (ativo != null) campos.add(builder.equal(root.get("ativo"), ativo));
            if (busca != null && !busca.isBlank()) {
                String texto = "%" + busca.trim().toLowerCase(java.util.Locale.ROOT) + "%";
                campos.add(builder.or(
                        builder.like(builder.lower(root.get("nomeCompleto")), texto),
                        builder.like(builder.lower(root.get("emailCorporativo")), texto),
                        builder.like(builder.lower(root.get("cargo")), texto)));
            }
            return builder.and(campos.toArray(jakarta.persistence.criteria.Predicate[]::new));
        };
        return usuarioRepository.findAll(filtro, PageRequest.of(
                Math.max(page, 0),
                Math.min(Math.max(size, 1), 200),
                Sort.by("id")
        )).map(UsuarioResumoDTO::de);
    }

    @GetMapping("/me")
    public UsuarioResumoDTO conta(Principal principal) {
        return usuarioRepository.findByEmailCorporativoIgnoreCase(principal.getName().trim())
                .map(UsuarioResumoDTO::de).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    @GetMapping("/cargos")
    public java.util.List<String> cargos() { return usuarioRepository.listarCargos(); }

    @GetMapping("/resumo")
    public Map<String, Long> resumoUsuarios() {
        return Map.of("total", usuarioRepository.count(),
                "ativos", usuarioRepository.countByAtivo(true),
                "inativos", usuarioRepository.countByAtivo(false));
    }

    public record AtualizarUsuarioDTO(String nomeCompleto, String emailCorporativo,
                                      String departamento, String cargo, boolean ativo) {}

    @PutMapping("/{id}")
    @Transactional
    public UsuarioResumoDTO atualizar(@PathVariable Long id, @RequestBody AtualizarUsuarioDTO dados) {
        if (dados.nomeCompleto() == null || dados.nomeCompleto().isBlank()
                || dados.nomeCompleto().length() > 150
                || dados.emailCorporativo() == null || dados.emailCorporativo().length() > 150
                || !dados.emailCorporativo().matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")
                || dados.departamento() == null || dados.departamento().isBlank()
                || dados.departamento().length() > 100
                || dados.cargo() == null || dados.cargo().isBlank() || dados.cargo().length() > 100) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Confira os dados do usuário.");
        }
        Usuario usuario = usuarioRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Usuário não encontrado."));
        usuario.setNomeCompleto(dados.nomeCompleto().trim());
        usuario.setEmailCorporativo(dados.emailCorporativo().trim());
        usuario.setDepartamento(dados.departamento().trim());
        usuario.setCargo(dados.cargo().trim());
        usuario.setAtivo(dados.ativo());
        return UsuarioResumoDTO.de(usuarioRepository.saveAndFlush(usuario));
    }

    @PostMapping("/cadastro")
    public ResponseEntity<?> cadastrar(
            @RequestBody CadastroUsuarioDTO dados) {

        try {
            Usuario usuario = usuarioService.cadastrar(dados);

            Map<String, Object> resposta = Map.of(
                    "mensagem", "Usuario cadastrado com sucesso!",
                    "id", usuario.getId(),
                    "nomeCompleto", usuario.getNomeCompleto(),
                    "emailCorporativo", usuario.getEmailCorporativo(),
                    "matricula", usuario.getMatricula(),
                    "departamento", usuario.getDepartamento()
            );

            return ResponseEntity.status(HttpStatus.CREATED)
                    .body(resposta);

        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest()
                    .body(Map.of("erro", e.getMessage()));
        }
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(
            @RequestBody LoginUsuarioDTO dados) {

        try {
            boolean autenticado = usuarioService.autenticar(dados);

            if (!autenticado) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                        .body(Map.of(
                                "erro",
                                "E-mail ou senha incorretos."
                        ));
            }

            String token = jwtService.gerarToken(
                    dados.emailCorporativo()
            );

            RespostaLoginDTO resposta = new RespostaLoginDTO(
                    "Login realizado com sucesso!",
                    dados.emailCorporativo(),
                    token
            );

            return ResponseEntity.ok(resposta);

        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest()
                    .body(Map.of("erro", e.getMessage()));
        }
    }
}
