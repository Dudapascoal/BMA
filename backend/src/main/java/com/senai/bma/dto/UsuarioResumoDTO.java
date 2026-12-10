package com.senai.bma.dto;

import com.senai.bma.model.Usuario;
import java.time.LocalDateTime;

public record UsuarioResumoDTO(
        Long id,
        String nomeCompleto,
        String emailCorporativo,
        String matricula,
        String departamento,
        LocalDateTime dataCadastro,
        String cargo,
        boolean ativo,
        LocalDateTime ultimoAcesso
) {
    public static UsuarioResumoDTO de(Usuario usuario) {
        return new UsuarioResumoDTO(
                usuario.getId(),
                usuario.getNomeCompleto(),
                usuario.getEmailCorporativo(),
                usuario.getMatricula(),
                usuario.getDepartamento(),
                usuario.getDataCadastro(),
                usuario.getCargo(),
                usuario.isAtivo(),
                usuario.getUltimoAcesso()
        );
    }
}

