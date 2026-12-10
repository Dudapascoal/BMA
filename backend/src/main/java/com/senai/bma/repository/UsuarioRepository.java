
package com.senai.bma.repository;

import com.senai.bma.model.Usuario;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UsuarioRepository extends JpaRepository<Usuario, Long>,
        org.springframework.data.jpa.repository.JpaSpecificationExecutor<Usuario> {

    Optional<Usuario> findByEmailCorporativoIgnoreCase(String emailCorporativo);

    boolean existsByEmailCorporativoIgnoreCase(String emailCorporativo);

    boolean existsByMatricula(String matricula);
    long countByAtivo(boolean ativo);
    @org.springframework.data.jpa.repository.Query("SELECT DISTINCT u.cargo FROM Usuario u ORDER BY u.cargo")
    java.util.List<String> listarCargos();
}
