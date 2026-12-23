/* eslint-disable security/detect-object-injection -- lookups by name into objects created without inherited keys */
/**
 * Localized display names of common built-in styles as they appear in RTF stylesheets written by localized
 * editors. Each entry maps the lower-case localized name to the English built-in name, which the built-in
 * style catalog then resolves to the canonical style id. The localized name stays the style's display name.
 *
 * @private
 */
const LOCALIZED: { [locale: string]: { [english: string]: string } } = {
    de: {
        'Normal': 'Standard', 'Title': 'Titel', 'Subtitle': 'Untertitel', 'Header': 'Kopfzeile', 'Footer': 'Fußzeile',
        'Footnote Text': 'Fußnotentext', 'Caption': 'Beschriftung', 'List Paragraph': 'Listenabsatz', 'Body Text': 'Textkörper',
        'Quote': 'Zitat', 'Hyperlink': 'Hyperlink', 'Strong': 'Fett', 'Emphasis': 'Hervorhebung', 'Heading': 'Überschrift'
    },
    fr: {
        'Normal': 'Normal', 'Title': 'Titre', 'Subtitle': 'Sous-titre', 'Header': 'En-tête', 'Footer': 'Pied de page',
        'Footnote Text': 'Notes de bas de page', 'Caption': 'Légende', 'List Paragraph': 'Paragraphe de liste',
        'Body Text': 'Corps de texte', 'Quote': 'Citation', 'Hyperlink': 'Lien hypertexte', 'Strong': 'Fort',
        'Emphasis': 'Accentuation', 'Heading': 'Titre'
    },
    es: {
        'Normal': 'Normal', 'Title': 'Título', 'Subtitle': 'Subtítulo', 'Header': 'Encabezado', 'Footer': 'Pie de página',
        'Footnote Text': 'Texto de nota al pie', 'Caption': 'Descripción', 'List Paragraph': 'Párrafo de lista',
        'Body Text': 'Texto independiente', 'Quote': 'Cita', 'Hyperlink': 'Hipervínculo', 'Strong': 'Textoennegrita',
        'Emphasis': 'Énfasis', 'Heading': 'Título'
    },
    it: {
        'Normal': 'Normale', 'Title': 'Titolo', 'Subtitle': 'Sottotitolo', 'Header': 'Intestazione', 'Footer': 'Piè di pagina',
        'Footnote Text': 'Testo nota a piè di pagina', 'Caption': 'Didascalia', 'List Paragraph': 'Paragrafo elenco',
        'Body Text': 'Corpo del testo', 'Quote': 'Citazione', 'Hyperlink': 'Collegamento ipertestuale', 'Strong': 'Grassetto',
        'Emphasis': 'Enfasi', 'Heading': 'Titolo'
    }
};

const BY_LOCAL_NAME: { [localName: string]: string } = Object.create(null);

(function build(): void {
    Object.keys(LOCALIZED).forEach((locale: string) => {
        const names: { [english: string]: string } = LOCALIZED[locale];
        Object.keys(names).forEach((english: string) => {
            if (english === 'Heading') {
                for (let level: number = 1; level <= 9; level++) {
                    BY_LOCAL_NAME[(names[english] + ' ' + level).toLowerCase()] = 'Heading ' + level;
                }
            } else if (BY_LOCAL_NAME[names[english].toLowerCase()] === undefined) {
                BY_LOCAL_NAME[names[english].toLowerCase()] = english;
            }
        });
    });
})();

/**
 * Maps a localized built-in style name to its English built-in name.
 *
 * @param {string} name - The style name as written in the RTF.
 * @returns {string | undefined} The English built-in name, or undefined when the name is not a known localized one.
 * @private
 */
export function _englishBuiltinName(name: string): string | undefined {
    const key: string = name.trim().toLowerCase();
    return Object.prototype.hasOwnProperty.call(BY_LOCAL_NAME, key) ? BY_LOCAL_NAME[key] : undefined;
}
