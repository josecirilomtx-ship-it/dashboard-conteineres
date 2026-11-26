"""Atalho para baixar BD_Entregas.csv do Google Drive para public/."""

from scripts.download_drive import NOME_ALVO, autenticar_drive, buscar_e_baixar_arquivo


if __name__ == "__main__":
    drive_service = autenticar_drive()
    buscar_e_baixar_arquivo(drive_service, NOME_ALVO)
