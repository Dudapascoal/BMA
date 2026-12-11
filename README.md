# BMA | Controle de Estoque e Slow Moving

http://3.209.142.173

Projeto integrador voltado ao controle de matéria-prima de baixo giro no setor automotivo. O painel ajuda a identificar materiais que ficam muito tempo sem movimentação e a revisar a necessidade de reposição antes de uma nova compra.

## Situação-problema

No cenário simulado da BMA, o consumo de chapa de aço caiu, mas a reposição continuou seguindo o planejamento anterior. Com isso, o material começou a se acumular no estoque, ocupando espaço, imobilizando capital e aumentando o risco de deterioração.

O projeto aplica o **Monozukuri** à gestão de estoque, com foco no **Muda**, o desperdício associado à compra de matéria-prima acima da necessidade.

## Funcionalidades

- **Dashboard de estoque** com indicadores, gráficos e registros de materiais de baixo giro.
- **Busca e filtros** por categoria e classificação de giro.
- **Consulta de registros** com detalhes e navegação entre páginas.
- **Modo demonstrativo** com dados simulados para usar o painel sem conexão com o banco.
- **Modo conectado** com autenticação e consulta aos dados pela API.

## Tecnologias

| Camada | Tecnologias |
| --- | --- |
| Interface | React, Vite e Lucide React |
| Servidor do painel e proxy | Node.js |
| API REST | Java 17, Spring Boot e Maven |
| Autenticação | JWT |
| Banco de dados e infraestrutura | MySQL, Amazon RDS e Amazon EC2 |


## Equipe

- Maria Eduarda Pascoal
- Brenda Tsutake
- Ana Julia Jonnsson
