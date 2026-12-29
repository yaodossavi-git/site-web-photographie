# Maison Nacre — Site Web Photographie & Vidéo

Site vitrine et de demande de devis sur mesure pour **Maison Nacre** (Photographie & Création Vidéo, basé à **Toulouse — France & international**).  
Conçu en HTML, CSS et JavaScript vanilla, avec génération automatique d'une fiche récapitulative PDF côté client et plusieurs modes d'envoi par e-mail.

---

## Pages & fonctionnalités

- **Accueil (`index.html`)**
  - En-tête sticky avec logo (`images/logo_site.png`), navigation desktop et **menu hamburger responsive** mobile (fermeture au clic extérieur, `Échap` ou redimensionnement).
  - Bannière Hero avec **animation machine à écrire en boucle** (respecte `prefers-reduced-motion`).
  - **Carrousel portfolio infini** (8 cartes : événements privés, mariage, professionnels, anniversaires, réseaux sociaux, vidéographie, shootings, reportage) avec flèches de navigation, défilement automatique fluide et pause au survol / toucher / focus clavier.
  - Section **À Propos** (titre animé machine à écrire + chiffres clés).
  - **FAQ interactive** en accordéon.
  - **Pied de page** avec liens de navigation, icônes SVG des réseaux sociaux (Instagram, TikTok, YouTube, Facebook) et e-mail de contact direct.
  - **Modale Espace Client** (Connexion / Inscription) présente sur toutes les pages.

- **Services & Prestations (`prestations.html`)**
  - Sélecteur de profil **Particulier** / **Je suis un professionnel**.
  - Formules proposées :
    - *Particulier* : **Événements Privés** (anniversaires, baptêmes, baby shower, grossesse/naissance, vlog) et **Préparatifs des Mariés**.
    - *Professionnel* : **Création de contenu pour auto-entrepreneurs & gestion des réseaux sociaux**.
  - Transmission automatique du statut et de la prestation sélectionnés vers `reservation.html` via `sessionStorage`.

- **Réservation & Devis PDF (`reservation.html`)**
  - Carte récapitulative synchronisée dynamiquement avec le formulaire.
  - Pré-remplissage automatique des coordonnées si le client est connecté.
  - Champ *Activité / Compte Instagram ou TikTok* affiché dynamiquement pour le profil **Professionnel**.
  - Génération d'une **fiche récapitulative PDF au format A4** via `jsPDF` (`2.5.1`).
  - Stratégie d'envoi automatique en cascade vers `delannoyfrankreich1914@gmail.com` :
    1. Backend PHP (`backend/send_booking.php`) avec le PDF en pièce jointe base64.
    2. Passerelle **FormSubmit AJAX** (si aucun serveur PHP ne répond).
    3. **Fallback hors ligne / erreur** : téléchargement automatique du PDF et bouton `mailto:` pré-rempli.

- **Mes Commandes (`commandes.html`)**
  - Espace personnel accessible uniquement aux utilisateurs connectés (lien **Mes Commandes** affiché dans la navigation et pastille de profil cliquable avec compteur de commandes).
  - Écran d'invitation à la connexion / inscription pour les visiteurs non connectés, avec mise à jour immédiate après authentification.
  - Compteurs synthétiques (*Total*, *Demandes transmises*, *À finaliser par e-mail*) et filtres par profil (**Toutes**, **Particulier**, **Professionnel**).
  - Cartes de commande complètes (référence, date de demande, statut d'envoi, prestation, date souhaitée, lieu, coordonnées, détails du projet).
  - Retéléchargement du **PDF** récapitulatif pour chaque commande, bouton `mailto:` si l'envoi automatique a échoué, et suppression avec confirmation en deux clics.

- **Contact (`contact.html`)**
  - Colonne éditoriale avec coordonnées (e-mail, localisation Toulouse, disponibilités lun–sam 9h–19h, réseaux sociaux).
  - Formulaire de contact direct avec pré-remplissage client, sélection d'objet, envoi via **FormSubmit AJAX** et fallback `mailto:` si l'envoi automatique est indisponible.

---

## Structure du projet

```text
site-web-photographie/
├── index.html                  # Page d'accueil (Hero, Portfolio, À Propos, FAQ, Auth)
├── prestations.html            # Choix du profil (Particulier / Pro) et de la prestation
├── reservation.html            # Formulaire de réservation + génération PDF (jsPDF)
├── commandes.html              # Espace client : historique des commandes connectées
├── contact.html                # Coordonnées et messagerie directe
├── css/
│   ├── style.css               # Design system, responsive, animations & composants UI
│   └── backend/
│       └── send_booking.php    # Script PHP d'envoi e-mail avec pièce jointe PDF
├── js/
│   └── app.js                  # Machine à écrire, menu mobile, auth, PDF, envoi e-mail, carrousel, FAQ, toast
├── images/
│   └── logo_site.png           # Logo officiel Maison Nacre
├── google-apps-script/
│   └── Code.gs                 # Envoi Gmail instantané + PDF sans FormSubmit
└── README.md
```

> **Point d'attention — chemin du script PHP**  
> Dans `js/app.js`, la constante `BACKEND_MAIL_ENDPOINT` pointe actuellement vers `backend/send_booking.php`, alors que le fichier se trouve dans `css/backend/send_booking.php`. Pour activer l'envoi via PHP sur un serveur compatible, déplacez le dossier `css/backend/` à la racine (`backend/send_booking.php`) **ou** mettez à jour `BACKEND_MAIL_ENDPOINT` dans `js/app.js`.

---

## Identité visuelle

| Rôle | Couleur | Code |
| :--- | :--- | :--- |
| Fond principal (Beige) | Beige doux | `#F6F1EA` |
| Fond secondaire | Beige sable | `#EFE8DE` |
| Accent principal | Rose poudré | `#E8C7C3` |
| Texte principal | Vert kaki foncé | `#2E382E` |
| Titres & accents | Marron profond | `#4A352D` |

- **Typographies** : `Cormorant Garamond` (titres & serif) et `Plus Jakarta Sans` (texte & interface) via Google Fonts.

---

## Dépendances externes (CDN)

- [Google Fonts](https://fonts.google.com/) (`Cormorant Garamond`, `Plus Jakarta Sans`)
- [jsPDF 2.5.1](https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js) (chargé sur `reservation.html`)
- Images d'illustration chargées depuis [Unsplash](https://unsplash.com/)

---

## Lancement local & tests

L'envoi automatique des formulaires est désactivé lorsque les pages sont ouvertes directement via `file://`. Lancez un petit serveur local pour tester toutes les fonctionnalités :

```powershell
# Option 1 : Python (hébergement statique / test FormSubmit)
python -m http.server 5500
# Puis ouvrir http://localhost:5500

# Option 2 : Serveur PHP intégré (après alignement du chemin backend/send_booking.php)
php -S localhost:8000
# Puis ouvrir http://localhost:8000
```

Vous pouvez aussi utiliser l'extension **Live Server** de VS Code (`http://localhost:5500`).

---

## Déploiement & configuration e-mail

### Solution recommandée : envoi instantané Gmail (sans FormSubmit, gratuit & avec PDF)

Le fichier `google-apps-script/Code.gs` permet de recevoir instantanément chaque commande (avec la vraie pièce jointe PDF) et chaque message de contact dans `delannoyfrankreich1914@gmail.com`, **sans aucune activation à refaire** et même sur un hébergement statique (GitHub Pages, Netlify, Vercel) :

1. Connectez-vous avec `delannoyfrankreich1914@gmail.com` sur [script.google.com](https://script.google.com/) et créez un **Nouveau projet**.
2. Remplacez le contenu de `Code.gs` par celui de `google-apps-script/Code.gs`.
3. Cliquez sur **Déployer → Nouveau déploiement → Application Web** :
   - *Exécuter en tant que* : **Moi** (`delannoyfrankreich1914@gmail.com`)
   - *Qui a accès* : **Tout le monde**
4. Autorisez l'accès Gmail, copiez l'URL se terminant par `/exec`, puis collez-la dans `js/app.js` :
   ```js
   const GOOGLE_SCRIPT_ENDPOINT = "https://script.google.com/macros/s/.../exec";
   ```

Une fois cette URL renseignée, `js/app.js` l'utilise automatiquement en priorité (et n'affiche plus le message d'activation FormSubmit).

### Fallback (PHP / FormSubmit)

1. **Hébergement** : déployez l'ensemble des fichiers sur un hébergement statique (**GitHub Pages**, **Netlify**, **Vercel**) ou sur un serveur **PHP** (pour utiliser `send_booking.php`).
2. **Destinataire** : les demandes de réservation et messages de contact sont configurés pour arriver sur `delannoyfrankreich1914@gmail.com` (constante `VENDOR_EMAIL` dans `js/app.js`, `ADMIN_EMAIL` dans `Code.gs` et `$to` dans `send_booking.php`).
3. **Activation FormSubmit** : utilisée uniquement si `GOOGLE_SCRIPT_ENDPOINT` est vide et qu'aucun serveur PHP n'est actif. Lors du tout premier envoi, cliquez sur le lien d'activation unique envoyé à `delannoyfrankreich1914@gmail.com`.

---

## Notes techniques & points à personnaliser

- **Espace client & commandes (`localStorage`)** : l'inscription/connexion et l'historique des commandes fonctionnent actuellement côté navigateur uniquement (`maison_nacre_accounts`, `maison_nacre_client` et `maison_nacre_orders` dans `localStorage`) — aucun mot de passe ni commande n'est stocké en base de données côté serveur.
- **Liens réseaux sociaux** : les liens Instagram, TikTok, YouTube et Facebook dans le pied de page et sur `contact.html` pointent actuellement vers les pages d'accueil génériques des plateformes ; pensez à les remplacer par les URL exactes des comptes Maison Nacre.
- **Mise en ligne Git** : dépôt associé `https://github.com/yaodossavi-git/site-web-photographie.git` (branche `main`).

---

© 2026 Maison Nacre — Photographie & Vidéo sur Mesure.
