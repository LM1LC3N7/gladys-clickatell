# Clickatell pour Gladys Assistant

**Non officiel**, sans lien avec Clickatell. Jamais testé avec un vrai compte Clickatell : le format de
l'API vient de la description OpenAPI officielle de la « One API » de Clickatell et de son tableau des
codes d'état et d'erreur (lus le 3 décembre 2026) ; les tests tournent contre un faux serveur construit
d'après eux.

Cette intégration envoie des SMS depuis vos scènes Gladys, par votre propre compte
[Clickatell](https://www.clickatell.com/) (One API). Chaque message est payé sur votre solde
Clickatell.

- **Envoi seulement** : rien n'est reçu, aucune réponse n'est lue.
- Un message ne part que de l'**action de scène** « Envoyer un SMS (Clickatell) » ou d'un clic sur le
  bouton « Envoyer un SMS de test ». Rien au démarrage, à une reconnexion, ni quand vous enregistrez la
  configuration.
- Les messages ne partent **que vers les numéros autorisés** saisis dans la configuration.

## SMS sans réponse et pays

Sans numéro à vous, Clickatell envoie des SMS **sans réponse** (1-way : le destinataire ne peut pas
répondre) depuis un numéro qu'il choisit. **Le SMS 1-way est interdit dans certains pays**, dont les
États-Unis : Clickatell y exige une **intégration bidirectionnelle** (2-way) avec son propre numéro (et,
pour les États-Unis, les commandes STOP/SUBSCRIBE activées). Clickatell refuse alors le message (erreurs
101, 110 ou 111), le module le dit dans le journal de la scène, et la place est rendue. Vérifiez les
règles des pays vers lesquels vous envoyez sur le portail Clickatell avant de compter sur cette
intégration pour une alarme.

## Avant de commencer

1. Créez un compte sur [clickatell.com](https://www.clickatell.com/) et approvisionnez-le.
2. Sur le portail Clickatell, créez une **intégration SMS** de type **One API** (1-way, ou 2-way avec
   votre propre numéro), puis copiez sa **clé d'API**. Si l'intégration n'accepte que certaines adresses
   IP, autorisez l'adresse depuis laquelle Gladys sort.
3. Dans Gladys, installez l'intégration, saisissez la clé et les numéros autorisés, enregistrez.
4. Cliquez sur **Vérifier le compte** : Clickatell dit s'il accepte la clé, et donne le solde. Ce bouton
   n'envoie aucun message.
5. Si vous le souhaitez, cliquez sur **Envoyer un SMS de test** (un SMS payant, compté dans le plafond)
   vers le premier numéro autorisé ou un autre numéro autorisé.

## Configuration

| Réglage                             | Rôle                                                                                                                                              |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Clé d'API Clickatell                | Gardée par Gladys dans sa base, jamais réaffichée, envoyée seulement à Clickatell (en-tête `Authorization` de `https://platform.clickatell.com`). |
| Numéros autorisés                   | Obligatoire. Les seuls numéros vers lesquels un message peut partir, format international, séparés par des virgules, 10 au plus.                  |
| Numéro d'émetteur                   | Facultatif, seulement pour une intégration 2-way : l'un de ses numéros, format international. Vide : Clickatell choisit l'émetteur (1-way).       |
| Nombre maximal de SMS par 24 heures | Plafond de sécurité, de 1 à 200 (20 par défaut). Voir plus bas.                                                                                   |
| Nombre maximal de parties           | De 1 à 10 (3 par défaut) : au-delà, le texte est coupé et se termine par « ... ». Votre compte Clickatell peut en permettre moins (erreur 100).   |
| Accents                             | « Les garder » (par défaut) ou « Simplifier » (voir plus bas).                                                                                    |

### Numéros acceptés

Seulement le format international : `+` ou `00`, puis l'indicatif du pays et le numéro (8 à 15
chiffres), par exemple `+33 6 12 34 56 78`, `0044 7700 900123`. Un numéro national (`06 12 34 56 78`)
est refusé : le module sert tous les pays et ne peut pas deviner lequel. Les espaces, points, tirets et
parenthèses sont ignorés. Clickatell reçoit le numéro sans son `+`.

Un numéro n'est jamais écrit en entier dans les journaux ni dans les messages : seuls les 3 premiers et
les 2 derniers chiffres apparaissent (`+336******78`).

## L'action de scène

« Envoyer un SMS (Clickatell) » a deux champs :

- **Texte** (obligatoire) : Gladys y remplace les variables de la scène.
- **Numéros** (facultatif) : certains des numéros autorisés, séparés par des virgules ; vide, tous. Un
  numéro hors de la liste, ou une valeur qui n'est pas du texte (une liste, un nombre), refuse toute
  l'action (rien n'est envoyé).

Sorties, pour les actions suivantes de la scène :

- `sent` : SMS acceptés par Clickatell ;
- `not_sent` : destinataires non atteints (refusés, non essayés, ou sans confirmation) ;
- `message_ids` : identifiants Clickatell (`apiMessageId`) des messages acceptés, séparés par des
  virgules ;
- `truncated` : vrai quand le texte a été coupé.

Quand rien n'est accepté, l'action échoue avec la raison dans le journal de la scène (« Rien envoyé : le
plafond de SMS par 24 heures est atteint », …) ; la scène continue. Les destinataires sont servis l'un
après l'autre, une requête chacun : un numéro refusé par Clickatell (numéro invalide ou injoignable,
destinataire qui a refusé les messages, 1-way interdit dans son pays, un 400 sans code) n'arrête pas le
suivant ; une clé refusée, une adresse non autorisée (erreur 7), un solde insuffisant, un compte ou une
intégration inactifs, le SMS non actif sur l'intégration, un numéro d'émetteur refusé, trop de parties,
une pause, une panne ou un délai dépassé arrêtent les suivants.

Gladys donne une minute à une action, sa propre attente de la connexion comprise ; le module en prend 40
secondes. Une requête dure 10 secondes au plus ; un destinataire à qui il reste moins de 16,5 secondes
(la requête et les deux écritures de `/data` autour) n'est pas essayé.

## Les garde-fous

- **Numéros autorisés seulement** : un numéro hors de la liste est refusé avant toute requête. La liste
  est relue juste avant chaque requête : un numéro retiré pendant que son message attend n'est pas
  envoyé.
- **Plafond quotidien** (24 heures glissantes) : un envoi qui porterait les SMS facturés des 24 dernières
  heures au-delà du réglage est refusé (un texte de 2 parties compte 2, chaque destinataire compte). Le
  nombre de parties est celui que calcule le module (Clickatell ne le donne pas dans sa réponse). Un
  message est compté et écrit dans `/data` avant que sa requête parte ; il n'est rendu que quand
  Clickatell ne l'a sûrement pas pris : une réponse 400, 401, 402 ou 404 (celles que la One API
  documente pour une requête refusée), un code d'erreur du tableau Clickatell qui signifie un refus,
  serveur introuvable, connexion refusée. Toute autre réponse 4xx (403, 408, 413, 422…) compte comme
  « a pu partir ». Un redémarrage ne remet donc pas le compte à zéro. Au démarrage, un envoi attend la
  lecture de `/data` (3 secondes au plus) ; une entrée abîmée de `/data` compte comme un message envoyé
  à ce moment-là. Quand `/data` est illisible, trop lent, ou ne peut pas être écrit (le statut le dit
  dans chaque cas), un budget de secours compté en mémoire s'applique : 2 SMS par 24 heures au plus ;
  au-delà, rien ne part tant que `/data` ne se lit et ne s'écrit pas de nouveau. Un redémarrage dans cet
  état repart de ce budget de secours. Un `/data` qui n'existe pas encore (premier démarrage) donne le
  plafond normal.
- **Parties** : un caractère étendu GSM (`€`, `[`, `{`…, 2 caractères chacun) à la frontière d'une
  partie peut faire facturer par Clickatell une partie de plus que ce que compte le module.
- **Pas de nouvel essai** quand un message a pu partir (délai dépassé, connexion coupée, erreur 5xx ou
  erreur interne 18 ou 19, réponse illisible ou qui ne dit pas `accepted`) : un second essai pourrait
  être un second message payant. Le résultat dit « envoyé(s) sans confirmation ».
- **Une requête à la fois** vers Clickatell ; 20 travaux au plus attendent leur tour, les suivants sont
  refusés.
- **Pause** : après une limite de débit (erreur 43, ou un 429 avec son `Retry-After`), entre 60 s et
  6 h ; après une erreur 5xx, 60 s, doublées à chaque nouvelle erreur, 6 h au plus. Rien n'est envoyé
  pendant la pause, boutons compris ; elle est gardée dans `/data`.
- **Clé refusée à l'envoi** (401, ou erreur 1, à l'envoi d'un message) : plus aucune scène ne
  l'utilise. Deux courtes empreintes (8 bits chacune, salées) sont gardées dans `/data`, jamais la clé.
  Le refus est levé en changeant la clé (une nouvelle clé est essayée même si ses empreintes
  coïncident), ou par un succès de l'un des deux boutons (qui l'essaient). Un 401 du bouton « Vérifier
  le compte » (API de solde) ne bloque pas l'envoi. Un 401 avec l'erreur 7 (adresse non autorisée)
  n'est pas non plus une clé refusée.
- **Solde insuffisant**, **adresse non autorisée**, **compte ou intégration inactifs**, **SMS non actif
  sur l'intégration**, **numéro d'émetteur refusé** : le statut le dit ; l'envoi suivant est tout de
  même essayé (Clickatell décide).

## Texte, accents et coût

Un SMS contient 160 caractères de l'alphabet SMS (GSM 7 bits), ou 153 par partie au-delà. Cet alphabet a
é, è, à, ù, ì, ò, Ç mais **pas** ê, â, î, ô, û, ë, ï, ç, œ, ’, « », ni les emojis : un seul d'entre eux
fait passer tout le texte en Unicode, 70 caractères par SMS (67 par partie). Les caractères
€ [ ] { } ^ ~ | \ comptent double.

« Simplifier » remplace ê par e, ç par c, œ par oe, ’ par ', « » par ", – par -, … par ..., l'espace
insécable par une espace. Un emoji reste tel quel.

Les caractères de contrôle et invisibles sont retirés, les sauts de ligne gardés.

## Statut

Le statut de l'intégration dit : prêt (avec le plafond), clé ou numéros autorisés absents ou
illisibles, numéro d'émetteur invalide, clé refusée, pause en cours et son heure de fin (UTC), solde
insuffisant, adresse non autorisée, compte ou intégration inactifs, SMS non actif, numéro d'émetteur
refusé au dernier envoi, configuration pas encore lue (nouvel essai après 5 s, 10 s, 30 s, 1 min, puis
toutes les 5 min), `/data` illisible ou trop lent, `/data` non écrit.

## Données

- Envoyé à Clickatell (`https://platform.clickatell.com/v1/message`, et `/v1/balance` pour le bouton
  de vérification) : la clé (en-tête), le canal `sms`, le numéro, le texte, et le numéro d'émetteur
  s'il est réglé.
- Gardé dans `/data/clickatell-state.json` : l'heure et le nombre de parties des messages des 24
  dernières heures, la pause en cours, le sel et les deux empreintes de 8 bits d'une clé refusée.
  Aucune clé, aucun numéro, aucun texte.
- Journaux : numéros masqués, nombre de parties, jamais le texte ni la clé.

## Limites

- Ce n'est pas un canal de messagerie Gladys : l'action « Envoyer un message » de Gladys ne passe pas
  par Clickatell. Exprès : un canal recevrait aussi les messages système de Gladys, autant de messages
  payants envoyés sans action de scène.
- Les accusés de réception ne sont pas suivis : « accepté » veut dire que Clickatell a pris le message,
  pas qu'il est arrivé.
- WhatsApp, que la One API propose aussi, n'est pas utilisé.
- Clickatell ne publie pas de limite de débit dans la description de la One API ; le module envoie une
  requête à la fois et suit une réponse de limite de débit si elle vient.

Clickatell et son logo sont des marques de leur titulaire. Cette intégration est non officielle, sans lien avec leur titulaire ni approuvée par lui.
