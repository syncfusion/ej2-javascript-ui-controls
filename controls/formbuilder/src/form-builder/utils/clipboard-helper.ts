import { FormNode } from '@syncfusion/ej2-form-renderer';
import { LocalNavigator } from '../types/form-schema';

/** @private */
export class ClipboardHelper {
    private static readonly CLIPBOARD_PREFIX: string = 'FORMBUILDER_FIELD:';

    // eslint-disable-next-line jsdoc/require-param, valid-jsdoc
    /**
     * @private
     */
    static async copyToClipboard(field: FormNode): Promise<void> {
        try {
            const jsonString: string = JSON.stringify(field, null, 2);
            const clipboardData: string = `${this.CLIPBOARD_PREFIX}${jsonString}`;
            await (navigator as LocalNavigator).clipboard.writeText(clipboardData);
        } catch (error) {
            console.error('Failed to copy to clipboard:', error);
            throw new Error(`Unable to copy field: ${error}`);
        }
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-returns
    /**
     * @private
     */
    static async readFromClipboard(): Promise<FormNode | null> {
        try {
            const clipboardText: string = await (navigator as LocalNavigator).clipboard.readText();

            if (!clipboardText.startsWith(this.CLIPBOARD_PREFIX)) {
                console.warn('Clipboard does not contain form field data');
                return null;
            }

            const jsonString: string = clipboardText.substring(this.CLIPBOARD_PREFIX.length);
            const field: FormNode = JSON.parse(jsonString) as FormNode;

            return field;
        } catch (error) {
            console.error('Failed to read from clipboard:', error);
            return null;
        }
    }

    // eslint-disable-next-line valid-jsdoc, jsdoc/require-returns
    /**
     * @private
     */
    static async hasClipboardData(): Promise<boolean> {
        try {
            const clipboardText: string = await (navigator as LocalNavigator).clipboard.readText();
            return clipboardText.startsWith(this.CLIPBOARD_PREFIX);
        } catch (error) {
            return false;
        }
    }

    // eslint-disable-next-line jsdoc/require-param, valid-jsdoc, jsdoc/require-returns
    /**
     * @private
     */
    static createUniqueField(sourceField: FormNode): FormNode {
        const timestamp: number = Date.now();
        const random: number = Math.floor(Math.random() * 1000);

        return {
            ...sourceField,
            id: `${sourceField.type}_${timestamp}_${random}`
        };
    }

    // eslint-disable-next-line valid-jsdoc
    /**
     * @private
     */
    static async clearData(): Promise<void> {
        try {
            await (navigator as LocalNavigator).clipboard.writeText('');
        } catch (error) {
            // ignore
        }
    }
}
