# Integração com Google Drive (API Route)

A leitura do `BD_Entregas.csv` agora acontece **100% no servidor Next.js**, através de:

```text
GET /api/entregas
```

Os scripts Python locais foram removidos: não existe mais comando de download local.

## 1. Conta de serviço

1. No [Google Cloud Console](https://console.cloud.google.com/), habilite a **Google Drive API**.
2. Crie uma **conta de serviço** e gere uma chave JSON.
3. Copie o e-mail da conta de serviço (`client_email`) e a chave privada (`private_key`).
4. Compartilhe o arquivo do Drive com esse e-mail (permissão de **leitor**).

> Também é possível compartilhar um Shared Drive com a conta de serviço. Se usar `DRIVE_FILE_ID`, a busca não depende do nome do arquivo.

## 2. Variáveis de ambiente

Copie `.env.example` para `.env.local`:

```powershell
Copy-Item .env.example .env.local
```

Preencha:

```dotenv
GOOGLE_CLIENT_EMAIL=conta-de-servico@seu-projeto.iam.gserviceaccount.com
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
DRIVE_FILE_ID=
DRIVE_FILE_NAME=BD_Entregas.csv
```

- `GOOGLE_PRIVATE_KEY`: mantenha os `\n` literais no `.env.local`; a rota converte para quebras de linha reais com `.replace(/\\n/g, "\n")`.
- `DRIVE_FILE_ID`: se preenchido, tem prioridade sobre `DRIVE_FILE_NAME`.
- `DRIVE_FILE_NAME`: padrão `BD_Entregas.csv`, usado quando não há ID.

`.env*`, `credentials.json` e `token.json` estão no `.gitignore`. `.env.example` é a única exceção versionada.

## 3. Uso no dashboard

- Ao abrir o painel sem dados locais, ele tenta sincronizar automaticamente com `/api/entregas`.
- Clique em **Carregar BD_Entregas.csv do Drive** na tela inicial ou em **Sincronizar Google Drive** no cabeçalho para buscar a versão mais recente.
- O horário da última atualização aparece no cabeçalho.
- O upload manual de `.xlsx`, `.xls` e `.csv` continua disponível como opção secundária.

A rota usa `export const dynamic = "force-dynamic"` e responde com `Cache-Control: no-store`, evitando cache estático antigo.

## 4. Erros comuns

| Mensagem | Causa provável |
| --- | --- |
| `Variável de ambiente GOOGLE_CLIENT_EMAIL não configurada` | `.env.local` ausente ou servidor iniciado antes de criar o arquivo. Reinicie `npm run dev`. |
| `Arquivo ... não encontrado no Google Drive` | Nome diferente, arquivo na lixeira ou não compartilhado com a conta de serviço. |
| `Erro 403` | Drive API desabilitada ou arquivo sem compartilhamento com a conta de serviço. |
| `Erro ao parsear a chave privada` | Chave corrompida ou sem os `\n` no `.env.local`. |
