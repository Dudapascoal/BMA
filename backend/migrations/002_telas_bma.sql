-- Execute no banco selecionado do projeto antes de iniciar a API atualizada.
-- A verificação das colunas permite retomar a execução após uma interrupção.
SET @bma_ddl = IF(
  (SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = DATABASE() AND table_name = 'usuarios' AND column_name = 'cargo') = 0,
  'ALTER TABLE usuarios ADD COLUMN cargo VARCHAR(100) NOT NULL DEFAULT ''Analista''',
  'SELECT 1'
);
PREPARE bma_stmt FROM @bma_ddl;
EXECUTE bma_stmt;
DEALLOCATE PREPARE bma_stmt;

SET @bma_ddl = IF(
  (SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = DATABASE() AND table_name = 'usuarios' AND column_name = 'ativo') = 0,
  'ALTER TABLE usuarios ADD COLUMN ativo BOOLEAN NOT NULL DEFAULT TRUE',
  'SELECT 1'
);
PREPARE bma_stmt FROM @bma_ddl;
EXECUTE bma_stmt;
DEALLOCATE PREPARE bma_stmt;

SET @bma_ddl = IF(
  (SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = DATABASE() AND table_name = 'usuarios' AND column_name = 'ultimo_acesso') = 0,
  'ALTER TABLE usuarios ADD COLUMN ultimo_acesso DATETIME(6) NULL',
  'SELECT 1'
);
PREPARE bma_stmt FROM @bma_ddl;
EXECUTE bma_stmt;
DEALLOCATE PREPARE bma_stmt;

CREATE TABLE IF NOT EXISTS bma_recursos (
  id VARCHAR(100) PRIMARY KEY,
  tipo VARCHAR(30) NOT NULL,
  conteudo TEXT NOT NULL,
  versao BIGINT NULL,
  atualizado_em DATETIME(6) NOT NULL,
  INDEX idx_bma_recursos_tipo (tipo)
);

