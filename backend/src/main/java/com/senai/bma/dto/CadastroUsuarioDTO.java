
package com.senai.bma.dto;

public record CadastroUsuarioDTO(
        String nomeCompleto,
        String emailCorporativo,
        String matricula,
        String departamento,
        String senha,
        String confirmarSenha
) {
}
