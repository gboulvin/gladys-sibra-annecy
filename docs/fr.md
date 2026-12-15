# Sibra Annecy

Prochains passages de bus du réseau Sibra (Annecy) à l'arrêt de votre choix.

## Installation

Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes. Cherchez **Sibra Annecy** et cliquez sur **Installer**. Attendez le démarrage du conteneur.

## Configuration

Ouvrez l'onglet **Configuration** et renseignez :

- **Arrêt** : le nom de l'arrêt, par ex. `BONLIEU` (accents et casse sans importance, tous ses quais sont utilisés) ;
- **Ligne** (facultatif) : uniquement cette ligne, par ex. `1` ;
- **Délai d'alerte** : le déclencheur de scène part quand le prochain bus passe dans ce nombre de minutes ;
- **Intervalle de rafraîchissement** : fréquence de calcul des passages (une minute minimum).

Le bouton **Vérifier l'arrêt et télécharger l'horaire** indique si l'arrêt est trouvé.

## Utilisation

L'intégration crée un appareil, **Sibra - <arrêt>**, avec deux fonctions : les minutes avant le prochain départ et un texte listant les suivants. Ajoutez-le depuis l'onglet de découverte, puis à vos tableaux de bord et scènes.

> Les heures sont les horaires **théoriques** du fichier GTFS ouvert de Sibra (data.gouv.fr). Il n'y a pas de temps réel : retards et suppressions ne sont pas affichés. Le fichier est téléchargé au changement d'arrêt puis une fois par semaine ; le service ne fonctionne qu'en France.

## Scènes et tableaux de bord

- **Déclencheur** _Bus bientôt au départ_ : émis une fois par bus quand il passe dans le délai d'alerte. Variables : ligne, destination, heure, minutes restantes, arrêt.
- **Action** _Obtenir le prochain départ_ : renvoie `found`, `line`, `headsign`, `time` et `minutes` (champ ligne facultatif).
- **Action** _Actualiser l'horaire_ : télécharge à nouveau l'horaire.
- **Widget** _Prochains passages_ : les cinq prochains bus de l'arrêt, avec un bouton d'actualisation.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez un ticket sur le [dépôt GitHub](https://github.com/gboulvin/gladys-sibra-annecy/issues).
