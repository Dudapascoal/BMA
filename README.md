<img width="1920" height="1080" alt="image" src="https://github.com/user-attachments/assets/f40034c3-820b-4ace-86aa-e6e1e82b52b6" /># BMA · Gestão de Materiais

O Dashboard segue a referência visual enviada, com fonte Google Sans local, menu escuro, cartões, gráficos e tabela compacta. O seletor de ano filtra os registros e os gráficos pela data do registro. O gráfico Situação dos Itens mostra a classificação de giro disponível na API; percentuais de evolução não são exibidos sem uma comparação calculada da base.

## Abrir o painel

Extraia o ZIP e execute **Iniciar-BMA.cmd** no Windows. O iniciador abre o painel em http://3.209.142.173 e inicia a API ampliada local na porta 8082. São necessários Java 17+ e Node.js 22.12+.

A conexão com a base usa as variáveis SPRING_DATASOURCE_URL, SPRING_DATASOURCE_USERNAME, SPRING_DATASOURCE_PASSWORD e BMA_JWT_SECRET. Se você já possui o bma-api.zip original, pode colocá-lo na raiz extraída ou na Área de Trabalho para o iniciador ler a configuração. Para acesso administrativo, configure BMA_ADMIN_IDS com os IDs autorizados, separados por vírgulas.

O painel compilado está em frontend/dist. Para recompilar o código-fonte do frontend, execute npm ci e npm run build dentro de frontend.

## Dados dos gráficos

Os valores demonstrativos foram retirados. Dashboard, Relatórios e Indicadores usam somente registros retornados pela API. Sem conexão ou autenticação, os gráficos apresentam uma mensagem de indisponibilidade.

O Dashboard consulta a distribuição completa dos registros do filtro, independentemente da paginação da tabela. Categorias, valores, faixas de dias e classificações são agregados a partir do estoque.

Relatórios e Indicadores utilizam os campos de estoque, entradas, saídas, ocupação e data do registro. Os cálculos e o período aparecem na tela. O giro usa saídas em 30 dias divididas pelo estoque atual. A cobertura usa estoque atual dividido pela média diária de saídas.

Os endpoints analíticos são `GET /api/estoque/distribuicao` e `GET /api/estoque/analise`. Quando esses endpoints não estão disponíveis, o frontend consulta todas as páginas de `GET /api/estoque` e calcula as mesmas distribuições usando os dados recebidos.

## Compatibilidade com a API original

A API original do ZIP oferece login, cadastro, estoque, resumo e materiais críticos. O frontend utiliza esses contratos sem exigir uma consulta adicional de perfil depois do login.

As operações adicionais de listagem/edição de usuários, planos e configurações precisam do backend ampliado incluído neste projeto. Enquanto esse backend não estiver habilitado, as telas continuam acessíveis e informam que a operação ainda não é oferecida pela API original.

Para habilitar o backend ampliado, execute `backend/migrations/002_telas_bma.sql` no banco do projeto, compile o backend com Java 17 e configure as variáveis de conexão. Inicie o frontend com `BMA_API_EXTENDED=true`.

## Configuração

- `BMA_API_ORIGIN` define a origem da API, por exemplo `http://127.0.0.1:8080`.
- `BMA_DB_PAUSED=true` apresenta o aviso de banco temporariamente desativado para preservar os créditos na AWS.
- `BMA_DB_PAUSED=false` permite consultar a API após o login.
- `BMA_API_EXTENDED=true` habilita os endpoints adicionais do backend ampliado.
- `BMA_ADMIN_IDS` recebe os IDs de contas administrativas existentes, separados por vírgula. A listagem e edição de usuários e a gravação das configurações exigem uma dessas contas.

O backend ampliado utiliza `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, `SPRING_DATASOURCE_PASSWORD` e `BMA_JWT_SECRET`. Compile dentro de `backend` com `mvnw.cmd -DskipTests package` no Windows ou `./mvnw -DskipTests package` no Linux. Inicie com `java -jar target/bma-api-0.0.1-SNAPSHOT.jar`.

## Desenvolvimento

O frontend é React, organizado em `src/components`, `src/pages` e `src/services`. A aparência utiliza os recursos locais do Figma.

Execute `npm ci` e `npm run dev` dentro de `frontend`. Mantenha `node server.mjs` na raiz em outro terminal para o proxy da API. Para gerar a versão de entrega e o arquivo de abertura direta, execute `npm run build`.

## Validação

Foram testados a abertura das oito telas sem autenticação, cadastro/login com a API original em banco temporário e geração dos gráficos de estoque, indicadores e relatórios. A conexão com a base fornecida também foi verificada por consultas de leitura.

A inspeção visual automatizada no navegador permanece limitada pela indisponibilidade da ferramenta de controle. A implantação do frontend e do backend em servidores AWS depende do ambiente de hospedagem do projeto.

