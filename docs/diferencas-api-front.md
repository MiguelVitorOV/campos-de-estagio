# Diferenças entre o Protótipo do Frontend e a API Atual

Documento gerado antes da adaptação das páginas em `src/pages/` para registrar exatamente o que difere entre a base visual (`campos-de-estagio`) e os contratos atuais da API (`Entrega 6`, versão `1.6.0`).

---

## 1. Infraestrutura, URL Base e Erros HTTP

| Item                              | Protótipo / Guia Base                                    | API Atual                                                                                                                | Adaptação no Frontend                                                                                                 |
| :-------------------------------- | :------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------- |
| URL base (`VITE_API_BASE_URL`)    | Exemplo usa prefixo `/api` (`http://localhost:3000/api`) | Rotas servidas na raiz (`/auth/login`, `/campos`, etc.)                                                                  | Configurar `VITE_API_BASE_URL=http://localhost:3000` (sem `/api`)                                                     |
| Formato de erro JSON              | `http.js` lê apenas `data.message`                       | API retorna `{ erro }`, `{ erro, detalhes }` (Zod `400`) ou `{ erro, mensagem, evidencia }` (`400 OCUPACAO_INACEITAVEL`) | `http.js` passa a ler `data.mensagem`, `data.erro` e `data.message` mantendo compatibilidade com `tests/http.test.js` |
| Autenticação (`POST /auth/login`) | Espera `{ token }`                                       | Retorna `{ id, nome, email, papel, token }` (JWT com expiração de `15m`)                                                 | Salvar `{ token, user: { id, nome, email, papel } }` em `localStorage`; deslogar automaticamente ao receber `401`     |

---

## 2. Telas do Contrato Comum (Entregas 4 e 5)

| Tela                                     | Expectativa do Protótipo                                                                                                                                               | Contrato Real da API                                                                                                                                                                                                                                         | Adaptação Aplicada                                                                                                                                                                                                    |
| :--------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Campos** (`CamposPage`, `CampoPage`)   | `CamposPage` tem filtro por `Classificação`, busca textual e `CampoPage` tem tabela de qualificação (`fieldAttributes`), custo/mês, score e abas de vínculos/contratos | `GET /campos` aceita `?municipioId=` e `?instituicaoId=`; `Campo` retorna `{ id, nome, endereco, classificacao, municipioId, instituicaoId }` (sem atributos estruturados ou custo). `CampoPage` pode cruzar `/consultorios`, `/preceptores` e `/avaliacoes` | Filtro de `municipioId` via API + busca textual e classificação no cliente; `CampoPage` carrega dados reais por `:id` (consultórios + ocupação, preceptores e avaliações), marcando contratos/vínculos como pendentes |
| **Consultórios** (`ConsultoriosPage`)    | Filtros por `Campo`, `Especialidade` e `Tipo de atendimento`                                                                                                           | `GET /consultorios` filtra por `?campoId=`; ocupação vem separada em `GET /consultorios/:id/ocupacao`                                                                                                                                                        | Filtro de `campoId` via API + filtros de especialidade/tipo no cliente; ação na tabela consulta `/consultorios/:id/ocupacao`                                                                                          |
| **Alunos e Alocações** (`AlocacoesPage`) | Tabela de alocações com coluna `Classificação da ocupação`; filtro por consultório e texto do aluno                                                                    | `GET /alocacoes` aceita `?consultorioId=` e `?alunoId=` e retorna objeto aninhado (`idAlocacao`, `aluno`, `consultorio`); classificação/alertas vêm em `POST /alocacoes` e `GET /consultorios/:id/ocupacao`                                                  | Filtro por consultório na API + busca de aluno no cliente; buscar ocupação por consultório para exibir a classificação em cada linha e exibir os alertas/evidência no retorno de `POST /alocacoes`                    |
| **Faixas** (`FaixasPage`)                | Listagem e edição de faixa                                                                                                                                             | `GET /faixas` (`?especialidadeId=&tipoAtendimento=`) e `PATCH /faixas/:id` (`{ ideal, maximoAceitavel }`)                                                                                                                                                    | Alinhamento direto com a API; edição liberada para `ADMIN`                                                                                                                                                            |
| **Importações** (`ImportacoesPage`)      | Botão de envio em lote e revisão por linha                                                                                                                             | `POST /importacoes` recebe JSON `{ linhas: [...] }` (sem upload `multipart/form-data`), `GET /importacoes/:id` lista `{ posicao, situacao, erros }` e `POST /importacoes/:id/confirmar` efetiva                                                              | Aceitar JSON colado ou upload `.json`/`.csv` convertido em `{ linhas }` no navegador, além de botão para carregar lote de exemplo                                                                                     |

---

## 3. Extras Já Existentes na API (X1 e X2)

| Tela                                                 | Expectativa do Protótipo                                                                               | Contrato Real da API                                                                                                                                                                                                                                                                                                                       | Adaptação Aplicada                                                                                                                                                                        |
| :--------------------------------------------------- | :----------------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Preceptores** (`PreceptoresPage`, `PreceptorPage`) | Colunas `Titulação`, `Campos` (múltiplos), `Disponibilidade`, `Score` e tabela `preceptorAttributes`   | `Preceptor` tem `{ id, crm, nome, especialidadeId, campoId }` (1 campo e 1 especialidade). Filtros `GET /preceptores`: `?campoId=` e `?especialidadeId=`. Não há campos `titulacao` ou `disponibilidade`                                                                                                                                   | Adaptar colunas para `CRM`, `Nome`, `Especialidade`, `Campo` e ações CRUD; em `PreceptorPage` exibir dados reais + avaliações vinculadas ao preceptor                                     |
| **Avaliações** (`AvaliacoesPage`)                    | Painel de **NPS** (Promotores, Neutros, Detratores), filtro por **Período** e lista de **Comentários** | `Avaliacao` + `Criterio` + `Score` trabalham com notas `0..10` por critério com peso (`POST /avaliacoes` calcula média ponderada `Math.round((somaPonderada / pesoTotal) * 10)`). Filtros de `GET /avaliacoes`: `alunoId`, `instituicaoId`, `campoId`, `preceptorId`, `data` (`AAAA-MM-DD`). Não há campo de comentário nem cálculo de NPS | Substituir o bloco de NPS/Comentários por indicadores reais das avaliações (média de notas/critérios, lista de avaliações por campo/preceptor, registro de avaliação e CRUD de critérios) |

---

## 4. Telas Derivadas (Sem Endpoint Dedicado) e Telas Futuras

### Telas populadas com cruzamento de rotas existentes

- **Painel de Indicadores (`PainelPage`):** o protótipo espera `Custo mensal total`, `Custo × Score` e `Status dos Campos` por contrato. Como `Contratos` ainda não têm endpoint, o painel exibe os indicadores reais disponíveis (`Campos`, `Consultórios`, `Alunos`, `Alocações`, `Média das notas em Avaliações`, distribuição por classificação de campo e saúde/versão da API via `/health` e `/version`), sinalizando que os indicadores financeiros aguardam o módulo de Contratos.
- **Distribuição por Especialidade (`DistribuicaoPage`):** o protótipo traz filtros `Período` e `Grade`. Como não existem entidades `Período` ou `Grade` na API, a tela cruza `/consultorios`, `/campos`, `/especialidades`, `/faixas` e `/alocacoes` para calcular `alocados`, `ideal`, `maximoAceitavel` e `saldo`, filtrando por **Campo**, **Especialidade** e **Tipo de atendimento**.

### Telas ainda sem backend (mantidas em modo de espera para o pós-congelamento)

- **Contratos (`ContratosPage`):** aguarda rotas de `Contrato` (1º item do backlog pós-congelamento).
- **Simulador de Cenários (`SimuladorPage`):** aguarda `POST /simulacoes` integrado a `Contratos` (2º item do backlog).
- **Vínculos (`VinculosPage`):** aguarda rotas de `Vinculo` (3º item do backlog).
- **Mapa (`MapaPage`):** aguarda coordenadas (`latitude`/`longitude`) em `Campo` / `GET /campos/geo`.

---

## 5. Regras de Domínio do Protótipo e `requisitos.md` (Guia para Evolução da API)

Estes pontos aparecem nos textos das telas do protótipo e em `requisitos.md` e ajudam a modelar corretamente os ajustes pós-congelamento:

1. **Avaliação ≠ Nota Acadêmica (RF-16 · `AvaliacoesPage`):**
   - *"Avaliação feita pelo aluno ao final do estágio, separadamente para campo e preceptor. A nota acadêmica do aluno é um registro distinto."*
   - **O que ajustar na API no futuro:** impedir ou separar avaliações de campo vs. preceptor (hoje `POST /avaliacoes` permite enviar `campoId` e `preceptorId` juntos compartilhando o mesmo `Score`), adicionar `comentario`, suporte a período/NPS ou manter critérios ponderados, e criar entidade/campo separado para `notaAcademica` em `Aluno` (sem misturar com avaliação de campo/preceptor). Além disso, pelo **RF-04**, avaliações de campo variam por `especialidadeId` e dia da semana.
2. **Dois modelos de Contrato (RF-10 / RF-11 · `ContratosPage`):**
   - **Modelo 1 (`UNICO_CAMPO`):** instituição contrata apenas o campo, que repassa internamente aos preceptores.
   - **Modelo 2 (`SEPARADO`):** contrato com o campo + contratos diretos com um ou mais preceptores (`idPreceptor` opcional em `Contrato`).
   - Campos previstos na tela: `codigo`, `contratado`, `modelo`, `valor`, `vigencia`, `situacao`.
3. **Vínculos, Carga Horária e Moradia Restrita (RF-09 / RF-18 / RNF-01 · `VinculosPage`):**
   - Cada vínculo une `aluno`, `campo`, `preceptor`, `periodo`, `semanas`, `horas` (carga horária) e `situacao`, com histórico de alterações (autor, data, motivo) e motivo de recusa pelo campo.
   - A moradia do aluno é dado sensível (`RNF-01`): deve ser exibida apenas em granularidade de região/bairro e sob demanda/autorização (*"Revelar moradia"*).
4. **Geolocalização apenas como apoio (RF-01 / RNF-01 · `MapaPage`):**
   - *"Geolocalização é informação de apoio, nunca fator único de decisão. Moradia de aluno somente em granularidade de região."*
   - Classificação do campo (`Inflexível`, `Flexível`, `Parceiro` — RF-03) define a cor dos marcadores no mapa.
