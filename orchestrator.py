import os
import json
import requests
from pathlib import Path
from dotenv import load_dotenv

# Charger les variables d'environnement cachées (~/.hermes/.env)
env_path = Path.home() / ".hermes" / ".env"
load_dotenv(dotenv_path=env_path)

# Configuration des API
PRINTIFY_API_KEY = os.getenv("PRINTIFY_API_KEY")
PRINTIFY_SHOP_ID = os.getenv("PRINTIFY_SHOP_ID") # Ton ID de boutique Printify
ETSY_ACCESS_TOKEN = os.getenv("ETSY_ACCESS_TOKEN") # Ton Token OAuth2 Etsy
ETSY_SHOP_ID = os.getenv("ETSY_SHOP_ID")

# Chemins des fichiers locaux générés par Hermes
ASSETS_DIR = Path("./assets/pending")
METADATA_FILE = Path("./metadata.json")
MANIFEST_FILE = Path("./manifest.json")

def load_json_file(file_path):
    """Charge un fichier JSON local de manière sécurisée."""
    if not file_path.exists():
        raise FileNotFoundError(f"Fichier requis manquant : {file_path}")
    with open(file_path, "r", encoding="utf-8") as f:
        return json.load(f)

def upload_image_to_printify(image_path):
    """Phase 3.1 : Téléverse l'image générée dans la bibliothèque Printify."""
    print(f"📦 [Printify] Téléversement de l'image : {image_path.name}...")
    url = "https://api.printify.com/v1/uploads/images.json"
    headers = {"Authorization": f"Bearer {PRINTIFY_API_KEY}"}
    
    # On passe l'image en base64 ou via un envoi de fichier binaire
    with open(image_path, "rb") as img:
        files = {"file": (image_path.name, img, "image/png")}
        response = requests.post(url, headers=headers, files=files)
    
    if response.status_code != 200:
        raise Exception(f"Échec de l'upload d'image Printify : {response.text}")
    
    return response.json()["id"] # Retourne l'identifiant de l'image chez Printify

def create_printify_product(image_id, metadata):
    """Phase 3.2 : Applique l'image sur le t-shirt template (Bella+Canvas 3001)."""
    print("👕 [Printify] Création du produit sur le template Bella+Canvas 3001...")
    url = f"https://api.printify.com/v1/shops/{PRINTIFY_SHOP_ID}/products.json"
    headers = {
        "Authorization": f"Bearer {PRINTIFY_API_KEY}",
        "Content-Type": "application/json"
    }
    
    # Blueprint 12 (Bella+Canvas 3001), Print Provider 1 (Monster Digital) par défaut
    payload = {
        "title": metadata["title"],
        "description": metadata["description"],
        "blueprint_id": 12,
        "print_provider_id": 1,
        "variants": [{"id": 39433, "price": 1800, "is_enabled": True}], # Exemple variante taille/couleur
        "print_areas": [{
            "variant_ids": [39433],
            "placeholders": [{
                "position": "front",
                "images": [{"id": image_id, "x": 0.5, "y": 0.5, "scale": 1}]
            }]
        }]
    }
    
    response = requests.post(url, headers=headers, json=payload)
    if response.status_code != 200:
        raise Exception(f"Échec de la création du produit Printify : {response.text}")
    
    product_data = response.json()
    return product_data["id"], product_data["images"][0] # ID produit et lien de la maquette (mockup)

def publish_to_etsy_draft(metadata, mockup_url):
    """Phase 4 : Pousse les métadonnées SEO et le mockup sur Etsy en Draft."""
    print("🏪 [Etsy] Injection du produit dans la boutique Etsy (Mode Brouillon)...")
    url = f"https://openapi.etsy.com/v3/application/shops/{ETSY_SHOP_ID}/listings"
    headers = {
        "Authorization": f"Bearer {ETSY_ACCESS_TOKEN}",
        "x-api-key": os.getenv("ETSY_CLIENT_ID"),
        "Content-Type": "application/json"
    }
    
    # Payload d'architecture SEO Etsy
    payload = {
        "quantity": 999,
        "title": metadata["title"],
        "description": metadata["description"],
        "price": 24.99,
        "tags": metadata["tags"][:13], # Strictement limité à 13 tags par Etsy
        "who_made": "i_did",
        "when_made": "made_to_order",
        "is_supply": False,
        "state": "draft" # Crucial : arrive sous forme de brouillon pour validation humaine
    }
    
    response = requests.post(url, headers=headers, json=payload)
    if response.status_code != 201:
        raise Exception(f"Échec de la publication Etsy : {response.text}")
    
    print("🚀 [SUCCÈS] Produit injecté avec succès sur Etsy !")
    return response.json()["listing_id"]

def main():
    try:
        print("⚡ Démarrage du pipeline d'orchestration de l'Architecte...")
        
        # 1. Charger les données générées par l'agent
        metadata = load_json_file(METADATA_FILE)
        
        # Trouver la première image disponible dans le dossier des assets
        images = list(ASSETS_DIR.glob("*.png"))
        if not images:
            raise FileNotFoundError("Aucun asset visuel (.png) trouvé dans ./assets/pending/")
        target_image = images[0]
        
        # 2. Exécuter la chaîne logistique
        image_id = upload_image_to_printify(target_image)
        printify_id, mockup_url = create_printify_product(image_id, metadata)
        
        listing_id = publish_to_etsy_draft(metadata, mockup_url)
        
        print(f"🎉 Routine complète terminée. Printify ID: {printify_id} | Etsy Listing ID: {listing_id}")
        
    except Exception as e:
        print(f"❌ [ERREUR CRITIQUE SYSTEME] : {str(e)}")
        # Optionnel : Écrire l'erreur dans un fichier de log lu par Hermes
        with open("error_log.txt", "w") as err_file:
            err_file.write(str(e))

if __name__ == "__main__":
    main()
