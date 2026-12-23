/**
 * `w:documentProtection` DOM (`CT_DocProtect`, Transitional `wml.xsd`).
 *
 * Modeled flags: `edit` / `formatting` / `enforcement`. Password and hash attributes
 * (`AG_Password` / `AG_TransitionalPassword`) are preserved on flag-only updates and
 * dropped only when the element is removed.
 *
 * @private
 */
import { WML_TRANSITIONAL_NAMESPACE, NamespaceDeclaration, OpenXmlAttribute, OpenXmlChild, OpenXmlElement } from '../../core/xml/index';
import { wmlAttr, wmlElement } from '../document/wml';
import { InvalidPasswordError } from '../../core/errors/docx-error';
import { decodeBase64, encodeBase64 } from '../../core/compat/base64';
import {
    computeDocxProtectionHash,
    createProtectionSalt,
    DOCX_PROTECTION_ALGORITHM_SID,
    DOCX_PROTECTION_SPIN_COUNT,
    getLegacyPasswordKey
} from '@syncfusion/ej2-office-common';

/**
 * Cryptographic attributes of `w:documentProtection` that DocIO reads and writes
 * (ECMA-376-4 Transitional Migration: `cryptProviderType`, `cryptAlgorithmClass`,
 * `cryptAlgorithmType`, `cryptAlgorithmSid`, `cryptSpinCount`, `hash`, `salt`).
 * Word 2010+ `algorithmName` / `hashValue` / `saltValue` / `spinCount` stay opaque.
 *
 * @private
 */
export type DocumentProtectionCrypt = {
    readonly providerType?: string;
    readonly algorithmClass?: string;
    readonly algorithmType?: string;
    readonly algorithmSid?: string;
    readonly spinCount?: string;
    readonly hash?: string;
    readonly salt?: string;
};
const CRYPT_ATTRS: ReadonlyArray<string> = ['cryptProviderType', 'cryptAlgorithmClass', 'cryptAlgorithmType', 'cryptAlgorithmSid', 'cryptSpinCount', 'hash', 'salt'];
/** DocIO defaults written with a password (`DocxProtection` constants). */
const DEFAULT_PROVIDER_TYPE: string = 'rsaAES';
const DEFAULT_ALGORITHM_CLASS: string = 'hash';
const DEFAULT_ALGORITHM_TYPE: string = 'typeAny';
const SALT_LENGTH: number = 16;
/**
 * `ST_DocProtect` (Transitional `wml.xsd`). *
 *
 * @private
 */
export type DocumentProtectionEdit = 'none' | 'readOnly' | 'comments' | 'trackedChanges' | 'forms';
/**
 * Modeled `w:documentProtection` flags. Password/hash attributes are not included.
 *
 * @private
 */
export type DocumentProtectionFlags = {
    readonly edit?: DocumentProtectionEdit;
    readonly formatting?: boolean;
    readonly enforcement?: boolean;
};
const MODELED_PROTECTION_ATTRS: Set<string> = new Set(['edit', 'formatting', 'enforcement'].concat(CRYPT_ATTRS as string[]));
function wmlAttribute(element: OpenXmlElement, localName: string): string | undefined {
    const found: OpenXmlAttribute = element.attributes.find((attribute: OpenXmlAttribute) => attribute.localName === localName &&
        (attribute.namespaceUri === WML_TRANSITIONAL_NAMESPACE || attribute.namespaceUri === ''));
    return found == null ? undefined : found.value;
}
function isEmpty(value: string | undefined): boolean {
    return value === undefined || value.length === 0;
}
function parseOnOffAttribute(raw: string | undefined): boolean | undefined {
    if (raw === undefined || raw.length === 0) {
        return undefined;
    }
    const normalized: string = raw.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1' || normalized === 'on') {
        return true;
    }
    if (normalized === 'false' || normalized === '0' || normalized === 'off') {
        return false;
    }
    return undefined;
}
function onOffAttribute(localName: string, value: boolean): OpenXmlAttribute {
    return wmlAttr(localName, value ? 'true' : 'false');
}
function parseProtectionEdit(raw: string | undefined): DocumentProtectionEdit | undefined {
    if (raw === undefined) {
        return undefined;
    }
    switch (raw) {
    case 'none':
    case 'readOnly':
    case 'comments':
    case 'trackedChanges':
    case 'forms':
        return raw;
    // DocIO also accepts these hyphenated legacy spellings and normalizes them on write.
    case 'tracked-changes':
        return 'trackedChanges';
    case 'read-only':
        return 'readOnly';
    default:
        return undefined;
    }
}
/**
 * First-class `w:documentProtection` node.
 *
 * Kept public because {@link SettingsPart.documentProtectionNode} returns it (R7.3).
 *
 * @private
 */
export class DocumentProtection {
    private edit: DocumentProtectionEdit | undefined;
    private formatting: boolean | undefined;
    private enforcement: boolean | undefined;
    private crypt: DocumentProtectionCrypt;
    private leftoverAttributes: OpenXmlAttribute[];
    private readonly elementChildren: OpenXmlChild[];
    private readonly namespaceDeclarations: ReadonlyArray<NamespaceDeclaration>;
    private constructor(
        edit: DocumentProtectionEdit | undefined,
        formatting: boolean | undefined,
        enforcement: boolean | undefined,
        crypt: DocumentProtectionCrypt,
        leftoverAttributes: OpenXmlAttribute[],
        elementChildren: OpenXmlChild[],
        namespaceDeclarations: ReadonlyArray<NamespaceDeclaration>
    ) {
        this.edit = edit;
        this.formatting = formatting;
        this.enforcement = enforcement;
        this.crypt = crypt;
        this.leftoverAttributes = leftoverAttributes;
        this.elementChildren = elementChildren;
        this.namespaceDeclarations = namespaceDeclarations;
    }
    /**
     * Parse from a `w:documentProtection` element.
     *
     * @param {OpenXmlElement} element - The element.
     * @returns {DocumentProtection} The result.
     * @private
     */
    static fromElement(element: OpenXmlElement): DocumentProtection {
        const leftover: OpenXmlAttribute[] = element.attributes.filter(
            (attribute: OpenXmlAttribute) => !MODELED_PROTECTION_ATTRS.has(attribute.localName)
        );
        const hashRaw: string | undefined = wmlAttribute(element, 'hash');
        const crypt: DocumentProtectionCrypt = {
            providerType: wmlAttribute(element, 'cryptProviderType'),
            algorithmClass: wmlAttribute(element, 'cryptAlgorithmClass'),
            algorithmType: wmlAttribute(element, 'cryptAlgorithmType'),
            algorithmSid: wmlAttribute(element, 'cryptAlgorithmSid'),
            spinCount: wmlAttribute(element, 'cryptSpinCount'),
            // DocIO strips embedded whitespace from the stored hash.
            hash: hashRaw === undefined ? undefined : hashRaw.replace(/\s/g, ''),
            salt: wmlAttribute(element, 'salt')
        };
        return new DocumentProtection(parseProtectionEdit(wmlAttribute(element, 'edit')), parseOnOffAttribute(wmlAttribute(element, 'formatting')), parseOnOffAttribute(wmlAttribute(element, 'enforcement')), crypt, leftover, [...element.children], element.namespaceDeclarations);
    }
    /**
     * Build from modeled flags only (create path).
     *
     * @param {DocumentProtectionFlags} flags - The flags.
     * @returns {DocumentProtection} The result.
     * @private
     */
    static fromFlags(flags: DocumentProtectionFlags): DocumentProtection {
        return new DocumentProtection(flags.edit, flags.formatting, flags.enforcement, {}, [], [], []);
    }
    /**
     * Whether a password hash and salt are stored (so the protection can be removed only with the password).
     *
     * @returns {boolean} The result.
     * @private
     */
    hasPassword(): boolean {
        return !isEmpty(this.crypt.hash) && !isEmpty(this.crypt.salt);
    }
    /**
     * Snapshot of the DocIO crypt attributes.
     *
     * @returns {DocumentProtectionCrypt} The result.
     * @private
     */
    cryptAttributes(): DocumentProtectionCrypt {
        return { ...this.crypt };
    }
    /**
     * Verifies a candidate password exactly as DocIO's `VerifyPassword`: legacy 32-bit key,
     * stored salt, stored `cryptAlgorithmSid` (default 14) and a fixed 100 000 spins.
     *
     * @param {string | undefined} password - Candidate password; `undefined` is treated as empty.
     * @returns {boolean} `true` when it matches (or no password is stored).
     * @private
     */
    verifyPassword(password: string | undefined): boolean {
        if (!this.hasPassword()) {
            return true;
        }
        let salt: Uint8Array;
        try {
            salt = decodeBase64(this.crypt.salt);
        } catch (e) {
            return false;
        }
        const sid: string = isEmpty(this.crypt.algorithmSid) ? DOCX_PROTECTION_ALGORITHM_SID : this.crypt.algorithmSid;
        const hash: Uint8Array = computeDocxProtectionHash(salt, getLegacyPasswordKey(password == null ? '' : password), sid);
        return encodeBase64(hash) === this.crypt.hash;
    }
    /**
     * Replaces the stored password. A non-empty password writes DocIO's defaults (`rsaAES`, `hash`,
     * `typeAny`, sid 14, spin 100000) with a fresh random 16-byte salt; an empty or missing password
     * clears every crypt attribute (DocIO writes no hash for key 0).
     *
     * @param {string | undefined} password - New password.
     * @returns {void} Nothing is returned.
     * @private
     */
    setPassword(password: string | undefined): void {
        const key: number = getLegacyPasswordKey(password == null ? '' : password);
        if (key === 0) {
            this.crypt = {};
            return;
        }
        const salt: Uint8Array = createProtectionSalt(SALT_LENGTH);
        const hash: Uint8Array = computeDocxProtectionHash(salt, key, DOCX_PROTECTION_ALGORITHM_SID);
        this.crypt = {
            providerType: DEFAULT_PROVIDER_TYPE,
            algorithmClass: DEFAULT_ALGORITHM_CLASS,
            algorithmType: DEFAULT_ALGORITHM_TYPE,
            algorithmSid: DOCX_PROTECTION_ALGORITHM_SID,
            spinCount: String(DOCX_PROTECTION_SPIN_COUNT),
            hash: encodeBase64(hash),
            salt: encodeBase64(salt)
        };
    }
    /**
     * Throws when a password is stored and the candidate does not match.
     *
     * @param {string | undefined} password - Candidate password.
     * @returns {void} Nothing is returned.
     * @private
     */
    requirePassword(password: string | undefined): void {
        if (!this.verifyPassword(password)) {
            throw new InvalidPasswordError('The password is incorrect.');
        }
    }
    /**
     * Snapshot of modeled flags (password/hash attrs omitted).
     *
     * @returns {DocumentProtectionFlags} The result.
     * @public
     */
    flags(): DocumentProtectionFlags {
        const out: {
            edit?: DocumentProtectionEdit;
            formatting?: boolean;
            enforcement?: boolean;
        } = {};
        if (this.edit !== undefined) {
            out.edit = this.edit;
        }
        if (this.formatting !== undefined) {
            out.formatting = this.formatting;
        }
        if (this.enforcement !== undefined) {
            out.enforcement = this.enforcement;
        }
        return out;
    }
    /**
     * Replace modeled flags; leftover password/hash attributes are kept.
     *
     * @param {DocumentProtectionFlags} flags - The flags.
     * @returns {void} Nothing is returned.
     * @private
     */
    applyFlags(flags: DocumentProtectionFlags): void {
        this.edit = flags.edit;
        this.formatting = flags.formatting;
        this.enforcement = flags.enforcement;
    }
    /**
     * @returns {OpenXmlElement} The result.
     * @private
     */
    serialize(): OpenXmlElement {
        const modeled: OpenXmlAttribute[] = [];
        if (this.edit !== undefined) {
            modeled.push(wmlAttr('edit', this.edit));
        }
        if (this.formatting !== undefined) {
            modeled.push(onOffAttribute('formatting', this.formatting));
        }
        if (this.enforcement !== undefined) {
            modeled.push(onOffAttribute('enforcement', this.enforcement));
        }
        // DocIO order: provider type, class, type, sid, spin count, hash, salt.
        const crypt: ReadonlyArray<[string, string | undefined]> = [
            ['cryptProviderType', this.crypt.providerType],
            ['cryptAlgorithmClass', this.crypt.algorithmClass],
            ['cryptAlgorithmType', this.crypt.algorithmType],
            ['cryptAlgorithmSid', this.crypt.algorithmSid],
            ['cryptSpinCount', this.crypt.spinCount],
            ['hash', this.crypt.hash],
            ['salt', this.crypt.salt]
        ];
        for (const pair of crypt) {
            if (pair[1] !== undefined) {
                modeled.push(wmlAttr(pair[0], pair[1]));
            }
        }
        return wmlElement('documentProtection', {
            attributes: [...modeled, ...this.leftoverAttributes],
            children: this.elementChildren,
            ...(this.namespaceDeclarations.length > 0
                ? { namespaceDeclarations: this.namespaceDeclarations }
                : {})
        });
    }
}
