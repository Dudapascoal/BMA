
package com.senai.bma.service;

import com.senai.bma.dto.CadastroUsuarioDTO;
import com.senai.bma.model.Usuario;
import com.senai.bma.repository.UsuarioRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UsuarioService {

    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;

    public UsuarioService(
            UsuarioRepository usuarioRepository,
            PasswordEncoder passwordEncoder) {
        this.usuarioRepository = usuarioRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public Usuario cadastrar(CadastroUsuarioDTO dados) {

        if (dados.nomeCompleto() == null
                || dados.nomeCompleto().isBlank()
                || dados.emailCorporativo() == null
                || dados.emailCorporativo().isBlank()
                || dados.matricula() == null
                || dados.matricula().isBlank()
                || dados.departamento() == null
                || dados.departamento().isBlank()
                || dados.senha() == null
                || dados.confirmarSenha() == null) {
            throw new IllegalArgumentException(
                    "Preencha todos os campos obrigatorios.");
        }

        String email = dados.emailCorporativo().trim();

        if (!email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            throw new IllegalArgumentException(
                    "Informe um e-mail valido.");
        }

        if (dados.senha().length() < 8) {
            throw new IllegalArgumentException(
                    "A senha deve ter pelo menos 8 caracteres.");
        }

        if (!dados.senha().equals(dados.confirmarSenha())) {
            throw new IllegalArgumentException(
                    "As senhas nao coincidem.");
        }

        if (usuarioRepository.existsByEmailCorporativoIgnoreCase(email)) {
            throw new IllegalArgumentException(
                    "Este e-mail ja esta cadastrado.");
        }

        String matricula = dados.matricula().trim();

        if (usuarioRepository.existsByMatricula(matricula)) {
            throw new IllegalArgumentException(
                    "Esta matricula ja esta cadastrada.");
        }

        Usuario usuario = new Usuario();

        usuario.setNomeCompleto(dados.nomeCompleto().trim());
        usuario.setEmailCorporativo(email);
        usuario.setMatricula(matricula);
        usuario.setDepartamento(dados.departamento().trim());
        usuario.setSenhaHash(passwordEncoder.encode(dados.senha()));

        return usuarioRepository.save(usuario);
    }


    @Transactional
    public boolean autenticar(
            com.senai.bma.dto.LoginUsuarioDTO dados) {

        if (dados.emailCorporativo() == null
                || dados.emailCorporativo().isBlank()
                || dados.senha() == null
                || dados.senha().isBlank()) {
            throw new IllegalArgumentException(
                    "Informe o e-mail e a senha.");
        }

        var usuario = usuarioRepository
                .findByEmailCorporativoIgnoreCase(
                        dados.emailCorporativo().trim());

        if (usuario.isEmpty()
                || !usuario.get().isAtivo()
                || !passwordEncoder.matches(
                dados.senha(),
                usuario.get().getSenhaHash())) {
            return false;
        }

        usuario.get().registrarAcesso();
        return true;
    }

}
