import os
import secrets
import hashlib
import base64
import requests
from urllib.parse import urlparse, parse_qs
from pathlib import Path
from dotenv import load_dotenv

# Charger les variables d'environnement
env_path = Path.home() / ".hermes" / ".env"
load_dotenv(dotenv_path=env_path)

CLIENT_ID = os.getenv("ETSY_CLIENT_ID")
REDIRECT_URI = os.getenv("ETSY_REDIRECT_URI", "https://localhost")

if not CLIENT_ID:
    print("❌ ERREUR : ETSY_CLIENT_ID est manquant dans votre fichier ~/.hermes/.env")
    exit(1)

def generate_pkce():
    """Génère les codes de sécurité PKCE requis par l'API Etsy v3."""
    verifier = secrets.token_urlsafe(32)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().replace('=', '')
    return verifier, challenge

def run_oauth_flow():
    code_verifier, code_challenge = generate_pkce()
    state = secrets.token_urlsafe(16)
    
    # Demande des permissions de lecture boutique et d'écriture des fiches produits
    scopes = "listings_w%20shops_r"
    
    auth_url = (
        f"https://www.etsy.com/oauth/connect?"
        f"response_type=code&"
        f"client_id={CLIENT_ID}&"
        f"redirect_uri={REDIRECT_URI}&"
        f"scope={scopes}&"
        f"state={state}&"
        f"code_challenge={code_challenge}&"
        f"code_challenge_method=S256"
    )
    
    print("\n--- 🔐 ETAPE 1 : AUTORISATION ETSY ---")
    print("Copiez et collez l'URL suivante dans votre navigateur internet :\n")
    print(auth_url)
    print("\n--------------------------------------")
    
    print("\nAprès avoir accepté, vous serez redirigé vers une page (souvent blanche ou d'erreur) sur localhost.")
    redirected_url = input("Collez l'URL COMPLÈTE de la barre d'adresse ici : ")
    
    # Extraire le code d'autorisation de l'URL collée
    try:
        parsed_url = urlparse(redirected_url)
        code = parse_qs(parsed_url.query)['code'][0]
    except Exception:
        print("❌ Impossible de récupérer le code d'autorisation. Assurez-vous d'avoir collé l'URL entière.")
        return

    print("\n--- ⏳ ETAPE 2 : ECHANGE DE JETONS ---")
    token_url = "https://api.etsy.com/v3/public/oauth/token"
    
    payload = {
        "grant_type": "authorization_code",
        "client_id": CLIENT_ID,
        "redirect_uri": REDIRECT_URI,
        "code": code,
        "code_verifier": code_verifier
    }
    
    response = requests.post(token_url, data=payload)
    
    if response.status_code == 200:
        tokens = response.json()
        access_token = tokens["access_token"]
        refresh_token = tokens["refresh_token"]
        
        # Récupérer l'ID de la boutique lié à ce token
        shop_url = "https://openapi.etsy.com/v3/application/users/me/shops"
        headers = {
            "x-api-key": CLIENT_ID,
            "Authorization": f"Bearer {access_token}"
        }
        shop_response = requests.get(shop_url, headers=headers)
        shop_id = "INTROUVABLE"
        if shop_response.status_code == 200:
            shop_id = shop_response.json().get("shop_id", "INTROUVABLE")

        print("\n🎉 [SUCCÈS] Authentification réussie !")
        print("Voici les lignes à copier-coller à la fin de votre fichier ~/.hermes/.env :\n")
        print(f'ETSY_ACCESS_TOKEN="{access_token}"')
        print(f'ETSY_REFRESH_TOKEN="{refresh_token}"')
        print(f'ETSY_SHOP_ID="{shop_id}"')
    else:
        print(f"❌ Échec de l'authentification ({response.status_code}) : {response.text}")

if __name__ == "__main__":
    run_oauth_flow()
