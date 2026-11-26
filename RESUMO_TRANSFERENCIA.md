# Resumo de Transferência — Dashboard de Entregas

## Objetivo atual

Dashboard Next.js/TypeScript para gestão de entregas de contêineres. A fonte principal de dados é o `BD_Entregas.csv` do Google Drive, lido **diretamente no servidor Next.js** pela API Route `/api/entregas`, sem scripts Python locais.

## O que já está implementado

### Integração com Google Drive

- Rota `src/app/api/entregas/route.ts` com `googleapis`.
- Autenticação via `google.auth.GoogleAuth` usando `GOOGLE_CLIENT_EMAIL` e `GOOGLE_PRIVATE_KEY` (com `.replace(/\\n/g, "\n")`).
- Escopo somente leitura: `https://www.googleapis.com/auth/drive.readonly`.
- Busca por `DRIVE_FILE_ID` (prioridade) ou `DRIVE_FILE_NAME` (padrão `BD_Entregas.csv`).
- Download de arquivos binários/CSV ou exportação de Google Sheets nativos como CSV.
- Parsing no servidor com `parseWorkbook`, retornando o dataset processado em JSON.
- `export const dynamic = "force-dynamic"` e `Cache-Control: no-store`.
- `.env.example` documentando as variáveis necessárias.
- Botão **Sincronizar Google Drive** no cabeçalho e na tela inicial, com estado de carregamento.
- Exibição do horário da última atualização no cabeçalho.
- Sincronização automática ao abrir o painel sem dados persistidos.

### Dashboard

- Upload manual de `.xlsx`, `.xls` e `.csv` mantido como opção secundária.
- Persistência em `localStorage`.
- Filtros globais sincronizados: período, Hoje/Últimos 7 dias/Mês Atual, mês/ano, turno, letra, status, local e busca textual.
- KPIs, participação por local/material, evolução diária com média móvel de 7 dias, distribuição por turno, tempo médio por material, ocorrências Top 5.
- Cards de Primeira Viagem por Motorista (dia atual por padrão) e Intervalo Médio entre Entregas.
- Rankings de motoristas/cavalos e tabela analítica ordenável e paginada.
- Limpeza de ocorrências exportadas pelo SharePoint como JSON.

### Segurança

- `.gitignore` cobre `.env*`, `credentials.json`, `token.json`, `.venv`, `node_modules`, chaves e dados grandes; `.env.example` é exceção versionada.
- Scripts Python antigos (`scripts/download_drive.py` e `ler_drive.py`) e o comando local de download foram removidos.
- O arquivo estático `public/BD_Entregas.csv` foi removido para evitar cache antigo.

## Pendências

- Preencher `.env.local` com as credenciais da conta de serviço do Google Cloud.
- Compartilhar o arquivo do Drive com o e-mail da conta de serviço (ou informar `DRIVE_FILE_ID`).
- Validar a rota em produção com as credenciais reais.

## Último erro encontrado

Antes da migração:

> `BD_Entregas.csv não encontrado. Execute o download local para baixar a versão mais recente do Google Drive.`

Causa: o dashboard buscava o arquivo estático em `public/`, que só existia após executar o script Python local.

Situação atual: a rota `/api/entregas` substitui esse fluxo. Sem as variáveis de ambiente, a rota responde com erro orientando a configuração de `GOOGLE_CLIENT_EMAIL`/`GOOGLE_PRIVATE_KEY`.

## Como executar

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

Acesse `http://localhost:3000` e clique em **Sincronizar Google Drive**.
