# Resumo de Transferência — Dashboard de Entregas

## Objetivo atual

O projeto é um dashboard Next.js/TypeScript para gestão de entregas de contêineres. O fluxo atual prioriza a leitura do arquivo **`BD_Entregas.csv`** obtido do **Google Drive** por meio de um script Python, com carregamento automático/manual no painel pelo navegador.

## O que já está implementado

### Dashboard

- Upload manual de arquivos `.xlsx`, `.xls` e `.csv` via botão ou drag & drop.
- Leitura de todas as abas de planilhas, com seleção de aba ativa ou consolidação (`ALL`).
- Persistência do dataset em `localStorage`.
- Filtros globais sincronizados: período, Hoje/Últimos 7 dias/Mês Atual, mês/ano, turno, letra, status, local e busca textual.
- KPIs: Total de Viagens, Contêineres Entregues, Média Diária, Cumprimento de Prazo e Ocorrências.
- Participação percentual por local no card de Total de Viagens e por material no card de Contêineres Entregues.
- Evolução Diária com média móvel de 7 dias, toggle de exibição e cruzamento Data x Material.
- Distribuição por Turno na ordem `06X12 → 12X18 → 18X00 → 00X06`.
- Tempo Médio de Entrega por Material na ordem definida: Calcário, Calcítico, Dolomítico, Alumínio e Dunito.
- Card de Ocorrências com Top 5 motivos.
- Card de Primeira Viagem por Motorista com janelas 06h–18h e 18h–06h, filtros locais de Data/Turno/Letra e **dia atual selecionado por padrão**.
- Card de Intervalo Médio entre Entregas com filtro de data em ordem decrescente e quantidade de viagens/intervalos abaixo do valor médio.
- Rankings de motoristas e cavalos; no ranking de cavalos há total de horas trabalhadas e paradas.
- Tabela analítica ordenável e paginada.

### Compatibilidade CSV

- Suporte a delimitadores `;`, `,`, tabulação e `|`.
- Decodificação UTF-8 e Windows-1252.
- Aliases de cabeçalhos com/sem acentos, incluindo `Nº Nota Fiscal`, `Numero Cntr`, `Tempo Medio`, etc.
- Datas ISO, `dd/mm/aaaa`, `mm/dd/aa`, `dd/mm/aa` e seriais do Excel.
- Horários `HH:MM` e decimais.
- Limpeza de ocorrências exportadas pelo SharePoint como JSON: apenas o texto legível é exibido.

### Integração com Google Drive

- `scripts/download_drive.py`: autenticação OAuth com escopo somente leitura (`drive.readonly`), busca do arquivo mais recente chamado `BD_Entregas.csv` e download para `public/BD_Entregas.csv`.
- `ler_drive.py`: atalho na raiz para executar o mesmo fluxo.
- `npm run drive`: comando para rodar o download usando `.venv\Scripts\python.exe`.
- Botões no painel: **Atualizar do Drive** (cabeçalho) e **Carregar BD_Entregas.csv do Drive** (tela de upload).
- Após autorização inicial, o token é salvo em `token.json` e reaproveitado.
- Último download concluído: **1.342 registros**, período de **26/10/2026** a **25/11/2026**.

## Pendências

- Não há pendência funcional bloqueante.
- Em uma nova máquina, é necessário fornecer seu próprio `credentials.json` e autorizar o acesso uma vez; `credentials.json` e `token.json` **não** foram incluídos neste backup.
- Sempre que o CSV no Drive for atualizado, execute `npm run drive` e clique em **Atualizar do Drive**.
- Opcional: agendar a atualização automática do CSV ou trocar o arquivo estático em `public/` por uma API route caso queira disparar o download diretamente pelo navegador.

## Último erro encontrado

Erro relatado no painel:

> `BD_Entregas.csv não encontrado. Execute "npm run drive" para baixar a versão mais recente do Google Drive.`

Causa: o arquivo `public/BD_Entregas.csv` ainda não existia porque o download/autorização do Google Drive não havia sido concluído.

Situação atual: **resolvido**. A credencial OAuth foi autorizada, o script baixou o arquivo e o dashboard carregou os 1.342 registros sem erros no console. Também foi corrigido o texto das ocorrências, que vinha encapsulado em JSON do SharePoint.

## Como executar

```powershell
npm install
npm run dev
```

Para atualizar os dados do Drive:

```powershell
npm run drive
```

Ou, alternativamente:

```powershell
.venv\Scripts\python.exe ler_drive.py
```
