import { EmojiItemModel } from '../../../richtexteditor-ui/interface';

/** Built-in literal Unicode characters, always appended to the effective data.
 *
 * @hidden
 */
export const specialCharacterData: EmojiItemModel[] = [
    { value: '©', name: 'Copyright', keywords: ['legal', 'copyright'] },
    { value: '®', name: 'Registered', keywords: ['trademark', 'legal'] },
    { value: '™', name: 'Trademark', keywords: ['trade', 'mark'] },
    { value: '§', name: 'Section', keywords: ['legal', 'paragraph'] },
    { value: '¶', name: 'Pilcrow', keywords: ['paragraph'] },
    { value: '°', name: 'Degree', keywords: ['temperature', 'angle'] },
    { value: '±', name: 'Plus minus', keywords: ['math'] },
    { value: '×', name: 'Multiplication', keywords: ['times', 'math'] },
    { value: '÷', name: 'Division', keywords: ['divide', 'math'] },
    { value: '≠', name: 'Not equal', keywords: ['math'] },
    { value: '≤', name: 'Less than or equal', keywords: ['math'] },
    { value: '≥', name: 'Greater than or equal', keywords: ['math'] },
    { value: '∞', name: 'Infinity', keywords: ['math'] },
    { value: '€', name: 'Euro', keywords: ['currency', 'money'] },
    { value: '£', name: 'Pound', keywords: ['currency', 'sterling'] },
    { value: '¥', name: 'Yen', keywords: ['currency', 'yuan'] },
    { value: '¢', name: 'Cent', keywords: ['currency', 'money'] },
    { value: '•', name: 'Bullet', keywords: ['list', 'dot'] },
    { value: '…', name: 'Ellipsis', keywords: ['punctuation', 'dots'] },
    { value: '–', name: 'En dash', keywords: ['punctuation'] },
    { value: '—', name: 'Em dash', keywords: ['punctuation'] },
    { value: '←', name: 'Left arrow', keywords: ['direction'] },
    { value: '↑', name: 'Up arrow', keywords: ['direction'] },
    { value: '→', name: 'Right arrow', keywords: ['direction'] },
    { value: '↓', name: 'Down arrow', keywords: ['direction'] }
];
