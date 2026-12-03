// -----------------------------------------------------------------------------
// Texts shown to the user (status, buttons, scene errors), English and
// French. None of them ever holds the API key, a whole phone number or what
// Clickatell answered word for word (only its numeric error code, a fixed
// number of its "Errors Table").
// -----------------------------------------------------------------------------

const two = (n) => String(n).padStart(2, '0');

/** "14:05 UTC": the module serves every country, so the status names UTC. */
export function utcTime(t) {
  const d = new Date(t);
  return `${two(d.getUTCHours())}:${two(d.getUTCMinutes())} UTC`;
}

export const T = {
  status: {
    no_key: {
      en: 'Type the API key of your Clickatell SMS integration in the configuration.',
      fr: "Saisissez la clé d'API de votre intégration SMS Clickatell dans la configuration.",
    },
    bad_key: {
      en: 'The API key holds characters Clickatell keys never have (spaces, accents): copy it again.',
      fr: "La clé d'API contient des caractères qu'une clé Clickatell n'a jamais (espaces, accents) : copiez-la à nouveau.",
    },
    bad_sender: {
      en: 'The sender number does not read (international format with + or 00): nothing is sent until it is fixed, or left empty.',
      fr: "Le numéro d'émetteur est illisible (format international avec + ou 00) : rien n'est envoyé tant qu'il n'est pas corrigé, ou laissé vide.",
    },
    no_recipients: {
      en: 'Type the allowed numbers in the configuration: messages go only to them.',
      fr: 'Saisissez les numéros autorisés dans la configuration : les messages ne partent que vers eux.',
    },
    bad_recipients: {
      en: 'The allowed numbers do not read (international format with + or 00, 10 at most): nothing is sent until they are fixed.',
      fr: "Les numéros autorisés sont illisibles (format international avec + ou 00, 10 au plus) : rien n'est envoyé tant qu'ils ne sont pas corrigés.",
    },
    config_unread: (seconds) => ({
      en: `The configuration could not be read from Gladys: new try in ${seconds} s.`,
      fr: `La configuration n'a pas pu être lue depuis Gladys : nouvel essai dans ${seconds} s.`,
    }),
    refused: {
      en: 'Clickatell refused the API key at the last send (401): no scene uses it any more. Type another one, or check it with "Send a test SMS" or "Check the account".',
      fr: "Clickatell a refusé la clé d'API au dernier envoi (401) : plus aucune scène ne l'utilise. Saisissez-en une autre, ou vérifiez-la avec « Envoyer un SMS de test » ou « Vérifier le compte ».",
    },
    paused: (time, why) => ({
      en: `Clickatell ${why === 'rate_limited' ? 'asked to slow down (rate limit)' : 'is failing (5xx)'}: nothing is sent before ${time}.`,
      fr: `Clickatell ${why === 'rate_limited' ? 'a demandé de ralentir (limite de débit)' : 'est en panne (5xx)'} : rien n'est envoyé avant ${time}.`,
    }),
    credit: {
      en: 'Clickatell answered "insufficient account balance" at the last send: top up your Clickatell account.',
      fr: 'Clickatell a répondu « solde insuffisant » au dernier envoi : rechargez votre compte Clickatell.',
    },
    ip: {
      en: 'Clickatell refused the address Gladys sends from (error 7): allow it in the IP settings of the integration in the Clickatell portal, or remove the restriction.',
      fr: "Clickatell a refusé l'adresse depuis laquelle Gladys envoie (erreur 7) : autorisez-la dans les réglages IP de l'intégration sur le portail Clickatell, ou retirez la restriction.",
    },
    account: {
      en: 'Clickatell says the account is not active, or its demo access has expired: check the account in the Clickatell portal.',
      fr: "Clickatell dit que le compte n'est pas actif, ou que son accès de démonstration a expiré : vérifiez le compte sur le portail Clickatell.",
    },
    integration: {
      en: 'Clickatell says the integration of this API key is not active (error 3): turn it on in the Clickatell portal.',
      fr: "Clickatell dit que l'intégration de cette clé d'API n'est pas active (erreur 3) : activez-la sur le portail Clickatell.",
    },
    channel: {
      en: 'Clickatell says SMS is not active on the integration of this API key: add the SMS channel to it in the Clickatell portal.',
      fr: "Clickatell dit que le SMS n'est pas actif sur l'intégration de cette clé d'API : ajoutez-lui le canal SMS sur le portail Clickatell.",
    },
    sender: {
      en: 'Clickatell refused the sender number at the last send (suspended, or not a number of this integration): check it in the Clickatell portal, or leave the field empty.',
      fr: "Clickatell a refusé le numéro d'émetteur au dernier envoi (suspendu, ou pas un numéro de cette intégration) : vérifiez-le sur le portail Clickatell, ou laissez le champ vide.",
    },
    ready: (cap) => ({
      en: `Ready: messages leave only from a scene action or the test button, to the allowed numbers, ${cap} SMS per 24 hours at most.`,
      fr: `Prêt : un message ne part que d'une action de scène ou du bouton de test, vers les numéros autorisés, ${cap} SMS par 24 heures au plus.`,
    }),
    data_unwritable: {
      en: ' /data could not be written: until it is, 2 SMS per 24 hours at most leave.',
      fr: " /data n'a pas pu être écrit : tant qu'il ne l'est pas, 2 SMS par 24 heures au plus partent.",
    },
    data_unreadable: {
      en: ' /data is unreadable: until it is read, 2 SMS per 24 hours at most leave.',
      fr: " /data est illisible : tant qu'il n'est pas lu, 2 SMS par 24 heures au plus partent.",
    },
  },

  // Why a message did not leave, or may have left.
  reason: {
    no_key: { en: 'no API key', fr: "pas de clé d'API" },
    bad_key: { en: 'the API key does not read', fr: "la clé d'API est illisible" },
    bad_sender: { en: 'the sender number does not read', fr: "le numéro d'émetteur est illisible" },
    data_pending: { en: '/data is not read yet', fr: "/data n'est pas encore lu" },
    data_unsafe: {
      en: '/data is unreadable or could not be written: 2 SMS per 24 hours at most',
      fr: "/data est illisible ou n'a pas pu être écrit : 2 SMS par 24 heures au plus",
    },
    config_unread: {
      en: 'the configuration is not read yet',
      fr: "la configuration n'est pas encore lue",
    },
    no_recipients: {
      en: 'no allowed number in the configuration',
      fr: 'aucun numéro autorisé dans la configuration',
    },
    bad_recipients: {
      en: 'the allowed numbers of the configuration do not read',
      fr: 'les numéros autorisés de la configuration sont illisibles',
    },
    bad_number: {
      en: 'a number does not read (international format with + or 00)',
      fr: 'un numéro est illisible (format international avec + ou 00)',
    },
    national: {
      en: 'a number is written without its country code (start it with + or 00)',
      fr: 'un numéro est écrit sans son indicatif de pays (commencez-le par + ou 00)',
    },
    not_listed: {
      en: 'a number is not among the allowed numbers of the configuration',
      fr: "un numéro n'est pas parmi les numéros autorisés de la configuration",
    },
    empty_text: { en: 'the text is empty', fr: 'le texte est vide' },
    queue_full: {
      en: 'too many messages waiting for their turn',
      fr: 'trop de messages attendent leur tour',
    },
    time: { en: 'no time left for the request', fr: 'plus le temps de faire la requête' },
    stopped: { en: 'the integration stopped', fr: "l'intégration s'est arrêtée" },
    paused: { en: 'Clickatell asked for a pause', fr: 'Clickatell a demandé une pause' },
    cap: {
      en: 'the cap of SMS per 24 hours is reached',
      fr: 'le plafond de SMS par 24 heures est atteint',
    },
    refused: {
      en: 'the API key was refused (401)',
      fr: "la clé d'API a été refusée (401)",
    },
    ip: {
      en: 'the address of Gladys is not allowed on the account (error 7)',
      fr: "l'adresse de Gladys n'est pas autorisée sur le compte (erreur 7)",
    },
    credit: {
      en: 'insufficient account balance (402)',
      fr: 'solde du compte insuffisant (402)',
    },
    account: {
      en: 'account not active or demo expired',
      fr: 'compte inactif ou démonstration expirée',
    },
    integration: { en: 'integration not active (error 3)', fr: 'intégration inactive (erreur 3)' },
    channel: {
      en: 'SMS not active on the integration',
      fr: "SMS non actif sur l'intégration",
    },
    invalid: { en: 'refused by Clickatell (400)', fr: 'refusé par Clickatell (400)' },
    recipient: {
      en: 'number refused or not reachable by Clickatell',
      fr: 'numéro refusé ou injoignable pour Clickatell',
    },
    opted_out: {
      en: 'the recipient opted out (error 26)',
      fr: 'le destinataire a refusé les messages (erreur 26)',
    },
    sender: { en: 'sender number refused', fr: "numéro d'émetteur refusé" },
    usa: {
      en: 'the USA need a two-way integration with STOP/SUBSCRIBE (error 110 or 111)',
      fr: 'les États-Unis exigent une intégration bidirectionnelle avec STOP/SUBSCRIBE (erreur 110 ou 111)',
    },
    two_way: {
      en: 'the destination does not support two-way messaging (error 101)',
      fr: 'la destination ne prend pas en charge les échanges bidirectionnels (erreur 101)',
    },
    parts: {
      en: 'more parts than the account allows (error 100): lower the maximum parts per message',
      fr: 'plus de parties que le compte ne le permet (erreur 100) : baissez le nombre maximal de parties par message',
    },
    rate_limited: {
      en: 'Clickatell asked to slow down (rate limit)',
      fr: 'Clickatell a demandé de ralentir (limite de débit)',
    },
    server: { en: 'Clickatell failed (5xx)', fr: 'Clickatell en panne (5xx)' },
    timeout: { en: 'Clickatell did not answer in time', fr: "Clickatell n'a pas répondu à temps" },
    network: { en: 'network error', fr: 'erreur réseau' },
    redirect: { en: 'unexpected redirect', fr: 'redirection inattendue' },
    http: { en: 'unexpected answer', fr: 'réponse inattendue' },
    too_large: { en: 'answer too large', fr: 'réponse trop grande' },
    unreadable: { en: 'answer that does not read', fr: 'réponse illisible' },
    unknown_status: {
      en: 'message not confirmed as accepted',
      fr: 'message non confirmé comme accepté',
    },
  },

  /** The summary of a send, for the scene log and the test button. */
  summary({ accepted, uncertain, notSent, reasons, truncated }) {
    const why = (lang) => [...reasons].map((r) => T.reason[r]?.[lang] ?? r).join(', ');
    const parts = { en: [], fr: [] };
    if (accepted) {
      parts.en.push(`${accepted} SMS accepted by Clickatell`);
      parts.fr.push(`${accepted} SMS accepté(s) par Clickatell`);
    }
    if (uncertain) {
      parts.en.push(
        `${uncertain} sent without confirmation (may have left: not tried again, to avoid a second paid message)`,
      );
      parts.fr.push(
        `${uncertain} envoyé(s) sans confirmation (a pu partir : pas de nouvel essai, pour éviter un second message payant)`,
      );
    }
    if (notSent) {
      parts.en.push(`${notSent} not sent`);
      parts.fr.push(`${notSent} non envoyé(s)`);
    }
    let en = parts.en.join('; ');
    let fr = parts.fr.join(' ; ');
    if (reasons.size) {
      en += ` (${why('en')})`;
      fr += ` (${why('fr')})`;
    }
    if (truncated) {
      en += '. The text was cut to the maximum number of parts per message.';
      fr += '. Le texte a été coupé au nombre maximal de parties par message.';
    }
    return { en: `${en}.`.replace('..', '.'), fr: `${fr}.`.replace('..', '.') };
  },

  check: {
    ok: (balance) => ({
      en: `Clickatell accepted the API key.${balance ? ` Balance: ${balance}.` : ''}`,
      fr: `Clickatell a accepté la clé d'API.${balance ? ` Solde : ${balance}.` : ''}`,
    }),
    refused: {
      en: 'The Clickatell balance API refused the key (401). This alone does not block sending: the "Send a test SMS" button tells whether it can send.',
      fr: "L'API de solde Clickatell a refusé la clé (401). Cela seul ne bloque pas l'envoi : le bouton « Envoyer un SMS de test » dit si elle peut envoyer.",
    },
    refused_blocked: {
      en: 'The Clickatell balance API refused the key (401), and Clickatell had already refused it for sending: scenes still do not use it. Type another one, or check it with "Send a test SMS".',
      fr: "L'API de solde Clickatell a refusé la clé (401), et Clickatell l'avait déjà refusée à l'envoi : les scènes ne l'utilisent toujours pas. Saisissez-en une autre, ou vérifiez-la avec « Envoyer un SMS de test ».",
    },
  },

  testText: 'Gladys: test SMS from the Clickatell integration.',
};

/** An Error for a scene log: English first, then French. */
export function sceneError(message) {
  return new Error(`${message.en} | ${message.fr}`);
}

/** A reason alone, as a two-language message. */
export function reasonMessage(code, prefix = { en: 'Nothing sent', fr: 'Rien envoyé' }) {
  const r = T.reason[code] ?? { en: code, fr: code };
  return { en: `${prefix.en}: ${r.en}.`, fr: `${prefix.fr} : ${r.fr}.` };
}
