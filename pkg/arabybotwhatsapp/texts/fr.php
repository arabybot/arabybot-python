<?php
/**
 * ArabyBot WhatsApp for PrestaShop. Copyright (C) 2026 ArabyBot <support@arabybot.com>
 *
 * This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License
 * as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version.
 * It is distributed WITHOUT ANY WARRANTY. See the GNU General Public License for more details.
 *
 * @author    ArabyBot <support@arabybot.com>
 * @copyright 2026 ArabyBot
 * @license   https://www.gnu.org/licenses/gpl-3.0.html GPL-3.0-or-later
 */
return [
    'dir' => 'ltr',
    'title' => 'WhatsApp avec ArabyBot', 'connection' => 'Connexion', 'messages' => 'Messages', 'log' => 'Journal',
    'start' => 'Dans ArabyBot, ouvrez les outils pour développeurs, créez une clé d\'envoi et collez-la ici.', 'guide' => 'Pas à pas', 'enabled' => 'Envoyer les messages',
    'key' => 'Clé d\'envoi', 'keySaved' => 'Enregistrée, elle se termine par', 'keyHelp' => 'Laissez la case vide pour garder la clé enregistrée.', 'check' => 'Vérifier la connexion',
    'from' => 'Envoyer depuis', 'fromFirst' => 'Le premier numéro du compte', 'connected' => 'Connecté. Votre numéro :', 'problem' => 'Réponse d\'ArabyBot :',
    'phoneOptional' => 'Le téléphone est facultatif dans le formulaire d\'adresse de votre boutique, et un client sans numéro ne reçoit aucun message. Pour le demander : Clients > Adresses, « Définir les champs requis pour cette section », puis cochez « phone ».',
    'messagesHelp' => 'Chaque message est coupé tant que vous ne l\'activez pas. Créez d\'abord son modèle dans ArabyBot : copiez le texte prêt sous le message ; un modèle qui porte ce nom est choisi tout seul.',
    'kinds' => [
        'order' => ['Commande reçue', 'Au client, dès que la commande est passée'],
        'status' => ['Nouvel état', 'Au client, quand l\'état de la commande change : en préparation, expédiée, livrée…'],
        'tracking' => ['Numéro de suivi', 'Au client, quand la commande reçoit un numéro de suivi'],
        'owner' => ['Nouvelle commande, pour vous', 'Aux numéros WhatsApp de la boutique'],
    ],
    'template' => 'Modèle', 'none' => 'Aucun modèle', 'pending' => 'en attente chez Meta', 'places' => 'Ce qui va dans chaque case', 'readyTitle' => 'Texte prêt', 'readyHelp' => 'Dans ArabyBot, créez un modèle avec ce nom et la catégorie « Utilitaire », puis collez le texte :', 'copy' => 'Copier', 'copied' => 'Copié',
    'samplesHelp' => 'Exemples pour Meta :', 'notify' => 'Seulement pour les états dont PrestaShop prévient déjà le client par e-mail', 'only' => 'Ou choisissez vous-même les états', 'onlyHelp' => 'Dès qu\'un état est coché, seuls les états cochés comptent.', 'onlyFor' => 'Les états qui comptent',
    'owners' => 'Vos numéros', 'ownersHelp' => 'Avec l\'indicatif du pays, cinq au plus, séparés par des virgules.',
    'test' => 'Envoyer un essai', 'testTo' => 'Votre numéro avec l\'indicatif', 'testHelp' => 'Un vrai message WhatsApp avec des valeurs d\'exemple, au prix habituel de Meta. Enregistrez d\'abord.', 'testMissing' => 'Enregistrez d\'abord un modèle pour ce message et écrivez un numéro avec son indicatif.', 'send' => 'Envoyer', 'sent' => 'Envoyé sur WhatsApp', 'notSent' => 'Non envoyé :',
    'save' => 'Enregistrer', 'saved' => 'Enregistré.', 'savedOff' => 'Enregistré. « Envoyer les messages » est coupé : rien ne part encore.', 'badKey' => 'Une clé d\'envoi commence par abk_', 'needsTemplate' => 'Choisissez un modèle avant d\'activer ce message.', 'needsSame' => 'Les modèles des langues doivent avoir le même nombre de cases.', 'needsOwner' => 'Écrivez d\'abord votre numéro.', 'broken' => 'La boutique n\'a pas répondu. Rechargez la page et réessayez.',
    'logEmpty' => 'Aucun message pour le moment.', 'order' => 'Commande', 'message' => 'Message', 'state' => 'État', 'time' => 'Heure', 'refresh' => 'Actualiser', 'run' => 'Envoyer ce qui attend',
    'cron' => 'Un message part avec la commande. Si ArabyBot ou WhatsApp ne répond pas à cet instant, la commande suivante emporte les messages en attente. Pour les jours calmes, faites ouvrir cette adresse par votre hébergement toutes les dix minutes :',
    'states' => ['sent' => 'Envoyé', 'waiting' => 'En attente', 'sending' => 'En cours', 'failed' => 'Non envoyé', 'skipped' => 'Laissé', 'unknown' => 'Incertain'],
    'reasons' => ['NO_PHONE' => 'Pas de numéro valable dans la commande', 'NO_ORDER' => 'La commande n\'existe plus', 'NO_TEMPLATE' => 'Aucun modèle pour ce message'],
    'fields' => ['customer' => 'Client', 'number' => 'Numéro de commande', 'store' => 'Boutique', 'total' => 'Total', 'payment' => 'Paiement', 'products' => 'Produits', 'status' => 'État', 'carrier' => 'Transporteur', 'tracking' => 'Numéro de suivi', 'link' => 'Page de suivi', 'city' => 'Ville', 'phone' => 'Téléphone du client'],
    'samples' => ['customer' => 'Sara Ali', 'number' => 'XKBKNABJK', 'store' => 'Votre boutique', 'total' => '120,00 €', 'payment' => 'Paiement à la livraison', 'products' => 'Chemise en lin × 2, Ceinture', 'status' => 'Expédiée', 'carrier' => 'Livraison Express', 'tracking' => '7781234', 'link' => 'https://example.com/suivi/7781234', 'city' => 'Casablanca', 'phone' => '+212 6 12 34 56 78'],
    'ready' => [
        'order' => ['prestashop_order', 'Bonjour {{1}}, nous avons bien reçu votre commande numéro {{2}} chez {{3}}. Le total est de {{4}} et le paiement est : {{5}}. Nous vous écrirons ici dès que quelque chose change.'],
        'status' => ['prestashop_status', 'Bonjour {{1}}, votre commande numéro {{2}} chez {{3}} a un nouvel état : {{4}}. Répondez à ce message si vous avez une question.'],
        'tracking' => ['prestashop_tracking', 'Bonjour {{1}}, votre commande numéro {{2}} chez {{3}} est en route avec {{4}}. Le numéro de suivi est {{5}}. Répondez à ce message si vous avez une question.'],
        'owner' => ['prestashop_new_order', 'Nouvelle commande numéro {{1}} chez {{2}}. Le total est de {{3}} et le paiement est : {{4}}. Les produits : {{5}}. Ouvrez l\'administration de la boutique pour la préparer.'],
    ],
];
