/* eslint-disable security/detect-object-injection -- indexes into the small column list this module reads */
import { WordDocument } from '../../document/document';
import { Section } from '../../document/section';
import { PageSetup, SizeF, VerticalAlignment } from '../../document/page-setup';
import { PageSetup as SectionPageSetup } from '../../sections/page-setup';
import { _RtfColumn, _RtfSectionDirect, _RtfSectionFormat, _RtfSectionState } from '../state/section-state';

/** The most text columns the DOM stores. */
const MAX_COLUMNS: number = 45;

/**
 * Implementation helper.
 *
 * @param {number} value - The value.
 * @param {number} min - The min.
 * @param {number} max - The max.
 * @returns {number} The result.
 */
function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
}

/**
 * Implementation helper.
 *
 * @param {'top' | 'center' | 'both' | 'bottom'} value - The value.
 * @returns {VerticalAlignment} The result.
 */
function alignmentOf(value: 'top' | 'center' | 'both' | 'bottom'): VerticalAlignment {
    switch (value) {
    case 'center': return VerticalAlignment.Center;
    case 'both': return VerticalAlignment.Both;
    case 'bottom': return VerticalAlignment.Bottom;
    default: return VerticalAlignment.Top;
    }
}

/**
 * Implementation helper.
 *
 * @param {Section} section - The section.
 * @param {_RtfSectionDirect} direct - The direct.
 * @returns {void}
 */
function writeColumns(section: Section, direct: _RtfSectionDirect): void {
    const target: Section['columns'] = section.columns;
    const columns: _RtfColumn[] = direct.columns;
    target.clearToDefault();
    if (direct.equalWidth) {
        if (columns.length > 1) {
            target.setEqualWidthCount(Math.min(columns.length, MAX_COLUMNS));
            target.setSpacing(clamp(columns[0].space, 0, 1584));
        }
    } else {
        for (let i: number = 0; i < columns.length && i < MAX_COLUMNS; i++) {
            target.add(clamp(columns[i].width, 0, 1584), clamp(columns[i].space, 0, 1584));
        }
    }
    target.setSeparator(direct.separatorLine);
}

/**
 * Writes the settings collected for a section into the DOM section. Everything the reference writes at section
 * end is written for every section, default values included, and the settings it writes straight to the section
 * are written too, so the result does not depend on what the new section was copied from.
 *
 * @param {WordDocument} doc - The document (default tab width and facing pages are document settings).
 * @param {Section} section - The section to fill.
 * @param {_RtfSectionState} state - The collected settings.
 * @param {Section | undefined} previous - The section before this one, or undefined for the first.
 * @returns {void}
 * @private
 */
export function _writeSection(doc: WordDocument, section: Section, state: _RtfSectionState, previous: Section | undefined): void {
    const fmt: _RtfSectionFormat = state.fmt;
    const direct: _RtfSectionDirect = state.direct;
    const setup: PageSetup = section.pageSetup;
    // Margins are skipped when negative, as in the reference; the size only when both sides are positive.
    if (fmt.bottomMargin >= 0) { setup.margins.bottom = clamp(fmt.bottomMargin, 0, 1584); }
    if (fmt.leftMargin >= 0) { setup.margins.left = clamp(fmt.leftMargin, 0, 1584); }
    if (fmt.rightMargin >= 0) { setup.margins.right = clamp(fmt.rightMargin, 0, 1584); }
    if (fmt.topMargin >= 0) { setup.margins.top = clamp(fmt.topMargin, 0, 1584); }
    if (fmt.pageWidth > 0 && fmt.pageHeight > 0) {
        setup.pageSize = new SizeF(clamp(fmt.pageWidth, 1, 1584), clamp(fmt.pageHeight, 1, 1584));
    }
    setup.headerDistance = clamp(fmt.headerDistance, 0, 1584);
    setup.footerDistance = clamp(fmt.footerDistance, 0, 1584);
    doc.defaultTabStop = clamp(fmt.defaultTabWidth, 0, 1584);
    setup.verticalAlignment = alignmentOf(fmt.verticalAlignment === undefined ? 'top' : fmt.verticalAlignment);
    setup.differentOddAndEvenPages = fmt.facingPages;
    if (fmt.firstPageTray > 0) { setup.firstPageTray = fmt.firstPageTray; }
    if (fmt.otherPagesTray > 0) { setup.otherPagesTray = fmt.otherPagesTray; }
    // A section with no break word takes the break type of the section before it.
    if (!state.isSectionBreak) {
        if (previous !== undefined) { section.breakCode = previous.breakCode; }
    } else if (direct.breakCode !== undefined) {
        section.breakCode = direct.breakCode;
    }
    setup.differentFirstPage = direct.titlePage;
    // A new section is a copy of the one before it: only the numbering controls read for this section stay explicit.
    if (setup instanceof SectionPageSetup) {
        setup.resetNumberingState();
    }
    if (direct.pageNumberStyle !== undefined) { setup.pageNumberStyle = direct.pageNumberStyle; }
    if (direct.restartPageNumbers) { setup.restartPageNumbering = true; }
    if (direct.pageStart !== undefined) { setup.pageStartingNumber = Math.max(0, direct.pageStart); }
    if (direct.lineNumberStep !== undefined) { setup.lineNumberingStep = Math.max(0, direct.lineNumberStep); }
    if (direct.lineNumberDistance !== undefined) { setup.lineNumberingDistanceFromText = clamp(direct.lineNumberDistance, 0, 1584); }
    if (direct.lineNumberStart !== undefined) { setup.lineNumberingStartValue = Math.max(0, direct.lineNumberStart); }
    if (direct.lineNumberMode !== undefined) { setup.lineNumberingMode = direct.lineNumberMode; }
    if (direct.gutter !== undefined) { setup.gutter = clamp(direct.gutter, 0, 1584); }
    writeColumns(section, direct);
}
