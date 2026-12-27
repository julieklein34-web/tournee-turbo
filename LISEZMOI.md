# Tournée Turbo pour iPhone

iOS 16 ou plus récent. Le jeu est dans `www/`, l'enveloppe iPhone dans `App/`. Tout fonctionne hors ligne.

## Avec un Mac
1. Installe Xcode 26 ou plus récent (gratuit, App Store du Mac), puis ouvre `TourneeTurbo.xcodeproj`.
2. Clique sur le projet « TourneeTurbo », onglet **Signing & Capabilities**. Dans **Team**, choisis ton compte Apple (un compte gratuit suffit). Si Xcode refuse l'identifiant, remplace `com.tourneeturbo.jeu` par un identifiant à toi.
3. Branche l'iPhone, sélectionne-le en haut de la fenêtre, puis clique sur ▶.
4. Au premier lancement, active le **mode développeur** sur l'iPhone (Réglages > Confidentialité et sécurité), puis fais confiance à ton compte (Réglages > Général > VPN et gestion de l'appareil).

Avec un compte gratuit, l'app cesse de s'ouvrir au bout de 7 jours : il suffit de relancer ▶.

## Sans Mac
1. Mets ce dossier dans un dépôt GitHub. L'onglet **Actions** compile l'app sur un Mac de GitHub.
2. Télécharge `TourneeTurbo-ipa` à la fin de la compilation.
3. Ce fichier n'est pas signé. Un outil tiers comme Sideloadly (Windows ou Mac) le signe avec ton compte Apple et l'installe par câble. Même limite de 7 jours avec un compte gratuit.

## App Store
Il faut le programme développeur Apple (payant, à l'année). Dans Xcode : **Product > Archive**, puis **Distribute App**. TestFlight permet de le faire essayer avant la publication.
