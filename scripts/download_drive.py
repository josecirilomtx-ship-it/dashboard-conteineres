"""Baixa BD_Entregas.csv do Google Drive para public/, onde o dashboard pode lê-lo."""

from __future__ import annotations

import io
import os
from pathlib import Path

from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import InstalledAppFlow
from googleapiclient.discovery import build
from googleapiclient.http import MediaIoBaseDownload

# Permissão apenas de leitura no Google Drive (mais seguro)
SCOPES = ["https://www.googleapis.com/auth/drive.readonly"]

NOME_ALVO = os.getenv("DRIVE_FILE_NAME", "BD_Entregas.csv")
RAIZ = Path(__file__).resolve().parent.parent
CREDENTIALS_PATH = RAIZ / "credentials.json"
TOKEN_PATH = RAIZ / "token.json"
PASTA_DESTINO = RAIZ / "public"


def autenticar_drive():
    creds = None
    if TOKEN_PATH.exists():
        creds = Credentials.from_authorized_user_file(str(TOKEN_PATH), SCOPES)

    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            creds.refresh(Request())
        else:
            if not CREDENTIALS_PATH.exists():
                raise FileNotFoundError(
                    f"Arquivo {CREDENTIALS_PATH.name} não encontrado. "
                    "Baixe as credenciais OAuth do Google Cloud e salve na raiz do projeto."
                )
            flow = InstalledAppFlow.from_client_secrets_file(str(CREDENTIALS_PATH), SCOPES)
            creds = flow.run_local_server(port=0)
        TOKEN_PATH.write_text(creds.to_json(), encoding="utf-8")

    return build("drive", "v3", credentials=creds)


def buscar_e_baixar_arquivo(service, nome_arquivo: str, pasta_destino: Path = PASTA_DESTINO):
    pasta_destino.mkdir(parents=True, exist_ok=True)

    query = f"name = '{nome_arquivo}' and trashed = false"
    resultados = (
        service.files()
        .list(
            q=query,
            pageSize=10,
            fields="files(id, name, mimeType, modifiedTime)",
            orderBy="modifiedTime desc",
        )
        .execute()
    )

    arquivos = resultados.get("files", [])
    if not arquivos:
        print(f"Nenhum arquivo chamado '{nome_arquivo}' foi encontrado no seu Google Drive.")
        return None

    # Pega a versão modificada mais recentemente
    arquivo = arquivos[0]
    file_id = arquivo["id"]
    mime_type = arquivo["mimeType"]
    print(f"Arquivo encontrado: {arquivo['name']} (Modificado em: {arquivo['modifiedTime']})")

    # Se o arquivo tiver sido convertido para Planilha Google nativa, exporta como CSV
    if mime_type == "application/vnd.google-apps.spreadsheet":
        request = service.files().export_media(fileId=file_id, mimeType="text/csv")
    else:
        request = service.files().get_media(fileId=file_id)

    caminho_saida = pasta_destino / nome_arquivo
    with io.FileIO(caminho_saida, "wb") as fh:
        downloader = MediaIoBaseDownload(fh, request)
        done = False
        while not done:
            status, done = downloader.next_chunk()
            if status:
                print(f"Baixando '{nome_arquivo}': {int(status.progress() * 100)}%")

    print(f"Sucesso! Arquivo salvo em: {caminho_saida}")
    return caminho_saida


if __name__ == "__main__":
    drive_service = autenticar_drive()
    buscar_e_baixar_arquivo(drive_service, NOME_ALVO)
