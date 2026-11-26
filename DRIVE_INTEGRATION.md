# Integração com Google Drive

O dashboard pode carregar `BD_Entregas.csv` diretamente do arquivo baixado para `public/`.

## 1. Credenciais

1. No Google Cloud Console, crie/configure um projeto com a API do Google Drive habilitada.
2. Crie credenciais OAuth do tipo ** aplicativo desktop ** e baixe o JSON.
3. Salve o arquivo como `credentials.json` na raiz deste projeto.

Na primeira execução, o navegador será aberto para autorizar o acesso. O token gerado será salvo em `token.json` e reaproveitado nas próximas execuções.

## 2. Baixar o CSV

```powershell
npm run drive
```

O script salva o arquivo em:

```text
public/BD_Entregas.csv
```

## 3. Carregar no dashboard

- Na tela de upload, clique em **Carregar BD_Entregas.csv do Drive**; ou
- Com o painel já aberto, clique em **Atualizar do Drive** no cabeçalho.

O arquivo é lido pelo mesmo parser de CSV usado no upload manual, então todos os filtros, KPIs, gráficos e cards são atualizados normalmente.
