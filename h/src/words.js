const WORDS = {
  en: {
    panel: 'Damaged Arabic text',
    fine: 'No damaged Arabic text in this record.',
    one: 'Repair',
    all: count => `Repair all ${count} fields`,
    more: count => (count === 1 ? 'And one more text in this field.' : `And ${count} more texts in this field.`),
    lost: 'The question marks stay: those letters were never saved. Only a backup has them.',
    save: 'Read the repaired text, then save the record.',
  },
  fr: {
    panel: 'Texte arabe abîmé',
    fine: 'Aucun texte arabe abîmé dans cet enregistrement.',
    one: 'Réparer',
    all: count => `Réparer les ${count} champs`,
    more: count => (count === 1 ? 'Et un autre texte dans ce champ.' : `Et ${count} autres textes dans ce champ.`),
    lost: 'Les points d’interrogation restent : ces lettres n’ont jamais été enregistrées. Seule une sauvegarde les contient.',
    save: 'Relisez le texte réparé, puis enregistrez.',
  },
  it: {
    panel: 'Testo arabo danneggiato',
    fine: 'Nessun testo arabo danneggiato in questo record.',
    one: 'Ripara',
    all: count => `Ripara tutti i ${count} campi`,
    more: count => (count === 1 ? 'E un altro testo in questo campo.' : `E altri ${count} testi in questo campo.`),
    lost: 'I punti interrogativi restano: quelle lettere non sono mai state salvate. Solo un backup le contiene.',
    save: 'Rileggi il testo riparato, poi salva il record.',
  },
  es: {
    panel: 'Texto árabe dañado',
    fine: 'No hay texto árabe dañado en este registro.',
    one: 'Reparar',
    all: count => `Reparar los ${count} campos`,
    more: count => (count === 1 ? 'Y otro texto en este campo.' : `Y ${count} textos más en este campo.`),
    lost: 'Los signos de interrogación se quedan: esas letras nunca se guardaron. Solo una copia de seguridad las tiene.',
    save: 'Lee el texto reparado y guarda el registro.',
  },
  de: {
    panel: 'Beschädigter arabischer Text',
    fine: 'Kein beschädigter arabischer Text in diesem Datensatz.',
    one: 'Reparieren',
    all: count => `Alle ${count} Felder reparieren`,
    more: count => (count === 1 ? 'Und ein weiterer Text in diesem Feld.' : `Und ${count} weitere Texte in diesem Feld.`),
    lost: 'Die Fragezeichen bleiben: Diese Buchstaben wurden nie gespeichert. Nur eine Sicherung enthält sie.',
    save: 'Den reparierten Text lesen, dann den Datensatz speichern.',
  },
};

/** The texts in the language of the person who edits, or in English. */
export const wordsFor = ctx => WORDS[(ctx.ui?.locale ?? 'en').slice(0, 2)] ?? WORDS.en;
