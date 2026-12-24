# Site Glacimo

Site vitrine avec un composeur de commande (Vite + TypeScript, sans serveur). La commande part dans WhatsApp.

    npm install
    npm run dev      # http://localhost:5188
    npm run build    # dossier dist/ à mettre en ligne

## À valider avec Glacimo avant la mise en ligne
- **Prix** : aucun prix n'est publié par Glacimo. Ceux de `src/data.ts` sont inventés pour la démonstration. Une fois corrigés, passer `PRIX_CONFIRMES` à `true`.
- **WhatsApp** : `WHATSAPP` contient le 94 95 83 83 (numéro de la page Facebook). Vérifier qu'il est bien sur WhatsApp. Pendant les essais, `VITE_WHATSAPP` (fichier `.env.local`, ou Environment Variables sur Vercel) envoie les commandes à un autre numéro ; le retirer avant l'ouverture, puis republier.
- **Adresses et horaires** : viennent de Tripadvisor et Mindtrip. Horaires connus pour le Centre aéré seulement.
- **Nappages, garnitures, supports, retrait sur place** : choix de démonstration.
- **Logo** : retracé en vectoriel d'après la page Facebook. Remplacer `public/logo.svg` par l'original si possible.

## Sources
- Facebook (20 parfums, slogan, logo, téléphone, e-mail) : https://www.facebook.com/people/Glacimo/100027157073490/
- Instagram : https://www.instagram.com/glacimoglaces/
- Tripadvisor : https://www.tripadvisor.com/Restaurant_Review-g293823-d21307152-Reviews-Glacimo-Niamey.html
- Mindtrip (horaires, position) : https://mindtrip.ai/restaurant/niamey-niger/glacimo-centre-aere/re-NT16YfYe

## Images
Toutes les glaces sont des rendus 3D faits pour ce site (`outils/rendu/glaces.py`, Blender 3.4), libres de droits.
Les 10 parfums de l'accueil se choisissent dans `src/data.ts` (`ACCUEIL`) ; chacun doit avoir son image `public/img/hero_<id>.webp`.
