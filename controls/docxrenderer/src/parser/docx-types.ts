/**
 * Error class for DOCX conversion failures.
 */
export class DocxConversionError extends Error {
    public readonly code: 'INVALID_PACKAGE' | 'PARSE_FAILED' | 'CONVERSION_FAILED' | 'UNKNOWN_FORMAT';
    public readonly cause?: Error;

    constructor(
        message: string,
        code: 'INVALID_PACKAGE' | 'PARSE_FAILED' | 'CONVERSION_FAILED' | 'UNKNOWN_FORMAT',
        cause?: Error
    ) {
        super(message);
        this.name = 'DocxConversionError';
        this.code = code;
        this.cause = cause;
        (this as any).__proto__ = DocxConversionError.prototype;
    }
}

export interface DocxParseResult {
    success: boolean;
    error?: string;
    document?: any;
}
