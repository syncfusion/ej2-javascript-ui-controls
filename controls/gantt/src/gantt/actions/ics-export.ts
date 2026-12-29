import { Gantt } from '../base/gantt';
import { IGanttData, ITaskData, IcsExportProperties, BeforeIcsExportArgs, IcsExportCompleteArgs } from '../base/interface';
import { isAggregateRow } from '../base/utils';

const defaultFileName: string = 'GanttCalendarExport.ics';
const crlf: string = '\r\n';

/**
 * Gantt iCalendar export module.
 *
 * @hidden
 */
export class IcsExport {
    private parent: Gantt;
    private objectUrls: string[] = [];

    public constructor(parent: Gantt) {
        this.parent = parent;
    }

    /**
     * Returns the module name used by Gantt module injection.
     *
     * @returns {string} Module name.
     * @private
     */
    public getModuleName(): string {
        return 'icsExport';
    }

    /**
     * Exports the current Gantt view as an iCalendar file.
     *
     * @param {IcsExportProperties} properties Export options.
     * @returns {void}
     */
    public icsExport(properties?: IcsExportProperties): void {
        const exportProperties: IcsExportProperties = properties || {};
        const records: IGanttData[] = this.parent.currentViewData ? this.parent.currentViewData.slice() : [];
        const fileName: string = this.normalizeFileName(exportProperties.fileName);
        const args: BeforeIcsExportArgs = {
            cancel: false,
            fileName: fileName,
            records: records,
            properties: exportProperties
        };
        this.parent.trigger('beforeIcsExport', args);
        if (args.cancel) {
            return;
        }

        const warnings: string[] = [];
        const lines: string[] = [
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//Syncfusion//Gantt Chart//EN',
            'CALSCALE:GREGORIAN',
            'METHOD:PUBLISH'
        ];
        const uidCounts: Map<string, number> = new Map<string, number>();
        let recordCount: number = 0;
        const settings: IcsExportProperties = args.properties || {};
        const timezone: string = this.resolveTimezone(settings.timezone, warnings);

        for (let index: number = 0; index < args.records.length; index++) {
            const record: IGanttData = args.records[index as number];
            if (!this.isEligible(record, settings, warnings)) {
                continue;
            }
            const eventLines: string[] = this.buildEvent(record, index, uidCounts, timezone, warnings);
            if (eventLines.length > 0) {
                for (let lineIndex: number = 0; lineIndex < eventLines.length; lineIndex++) {
                    lines.push(eventLines[lineIndex as number]);
                }
                recordCount++;
            }
        }
        lines.push('END:VCALENDAR');

        const content: string = lines.join(crlf) + crlf;
        const blob: Blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
        this.download(blob, args.fileName);
        const completeArgs: IcsExportCompleteArgs = {
            fileName: args.fileName,
            recordCount: recordCount,
            fileSize: blob.size
        };
        this.parent.trigger('icsExportComplete', completeArgs);
    }

    /**
     * Releases download resources owned by this module.
     *
     * @returns {void}
     * @private
     */
    public destroy(): void {
        for (let index: number = 0; index < this.objectUrls.length; index++) {
            URL.revokeObjectURL(this.objectUrls[index as number]);
        }
        this.objectUrls = [];
    }

    private isEligible(record: IGanttData, settings: IcsExportProperties, warnings: string[]): boolean {
        if (isAggregateRow(record)) {
            return false;
        }
        if (!record || !record.ganttProperties) {
            warnings.push('Skipped a record without Gantt task data.');
            return false;
        }
        if (!settings.includeSummaryTasks && record.hasChildRecords) {
            return false;
        }
        if (settings.includeMilestones === false && record.ganttProperties.isMilestone) {
            return false;
        }
        if (!record.ganttProperties.startDate || !record.ganttProperties.endDate) {
            return settings.includeUnscheduledTasks === true && this.parent.allowUnscheduledTasks === true;
        }
        return true;
    }

    private buildEvent(record: IGanttData, index: number, uidCounts: Map<string, number>, timezone: string,
                       warnings: string[]): string[] {
        const properties: ITaskData = record.ganttProperties;
        let startDate: Date = properties.startDate;
        let endDate: Date = properties.endDate;
        const isUnscheduled: boolean = !startDate || !endDate;
        let lastDate: Date = null;
        if (isUnscheduled) {
            if (!startDate && !endDate) {
                // Duration only: same start (parent start, else cloneProjectStartDate) and end the Gantt UI uses.
                if (properties.duration > 0) {
                    startDate = this.parent.dateValidationModule.getValidStartDate(properties);
                    lastDate = this.parent.dateValidationModule.getValidEndDate(properties);
                }
            } else {
                startDate = lastDate = startDate || endDate;
            }
            if (!startDate || !lastDate || isNaN(startDate.getTime()) || isNaN(lastDate.getTime())) {
                warnings.push('Skipped an unscheduled record without a valid calendar date.');
                return [];
            }
            endDate = lastDate;
        }
        if (!startDate || !endDate || isNaN(startDate.getTime()) || isNaN(endDate.getTime()) || startDate.getTime() > endDate.getTime()) {
            warnings.push('Skipped a record with invalid calendar dates.');
            return [];
        }
        const uidBase: string = this.text(properties.taskId || properties.uniqueID || record.uniqueID || index);
        const count: number = uidCounts.get(uidBase) || 0;
        uidCounts.set(uidBase, count + 1);
        const uid: string = count ? uidBase + '-' + count : uidBase;
        const isMilestone: boolean = properties.isMilestone === true;
        const lines: string[] = ['BEGIN:VEVENT', 'UID:' + this.escape(uid),
            'SUMMARY:' + this.escape(properties.taskName || '')];
        if (isUnscheduled) {
            const nextDate: Date = new Date(endDate.getTime() + 86400000);
            lines.push('DTSTART;VALUE=DATE:' + this.formatDate(startDate, 'local', true),
                       'DTEND;VALUE=DATE:' + this.formatDate(nextDate, 'local', true));
        } else if (isMilestone) {
            const milestoneDate: string = this.formatDate(startDate, timezone, true);
            lines.push('DTSTART;VALUE=DATE:' + milestoneDate, 'DTEND;VALUE=DATE:' + milestoneDate);
        } else {
            lines.push('DTSTART:' + this.formatDate(startDate, timezone, false), 'DTEND:' + this.formatDate(endDate, timezone, false));
        }
        if (properties.notes) {
            lines.push('DESCRIPTION:' + this.escape(properties.notes));
        }
        if (!isUnscheduled && properties.duration !== undefined && properties.duration !== null) {
            lines.push('DURATION:PT' + Math.max(0, properties.duration) + 'H');
        }
        if (properties.resourceNames) {
            lines.push('ATTENDEE:' + this.escape(properties.resourceNames));
        }
        if (record.parentUniqueID) {
            lines.push('X-SYNCFUSION-PARENT-UID:' + this.escape(record.parentUniqueID));
        }
        lines.push('END:VEVENT');
        return this.foldLines(lines);
    }

    private resolveTimezone(timezone: string, warnings: string[]): string {
        const requested: string = timezone || 'UTC';
        if (requested === 'UTC' || requested === 'local') {
            return requested;
        }
        try {
            new Intl.DateTimeFormat('en-US', { timeZone: requested }).format(new Date('2024-01-15T00:00:00.000Z'));
            return requested;
        } catch (error) {
            warnings.push('Unsupported timezone ' + requested + '; UTC was used.');
            return 'UTC';
        }
    }

    private formatDate(date: Date, timezone: string, dateOnly: boolean): string {
        const value: Date = new Date(date.getTime());
        if (timezone === 'local') {
            const localValue: Date = new Date(value.getTime() - value.getTimezoneOffset() * 60000);
            return this.dateValue(localValue, dateOnly, false);
        }
        return this.dateValue(value, dateOnly, timezone !== 'UTC');
    }

    private dateValue(date: Date, dateOnly: boolean, isCustomTimezone: boolean): string {
        if (dateOnly) {
            return this.pad(date.getUTCFullYear(), 4) + this.pad(date.getUTCMonth() + 1, 2) + this.pad(date.getUTCDate(), 2);
        }
        const suffix: string = isCustomTimezone ? 'Z' : 'Z';
        return this.pad(date.getUTCFullYear(), 4) + this.pad(date.getUTCMonth() + 1, 2) + this.pad(date.getUTCDate(), 2) +
            'T' + this.pad(date.getUTCHours(), 2) + this.pad(date.getUTCMinutes(), 2) + this.pad(date.getUTCSeconds(), 2) + suffix;
    }

    private foldLines(lines: string[]): string[] {
        const folded: string[] = [];
        for (let index: number = 0; index < lines.length; index++) {
            const line: string = lines[index as number];
            for (let offset: number = 0; offset < line.length; offset += 73) {
                folded.push((offset ? ' ' : '') + line.slice(offset, offset + 73));
            }
        }
        return folded;
    }

    private escape(value: string): string {
        return value.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,');
    }

    private text(value: Object | number): string {
        return String(value);
    }

    private pad(value: number, length: number): string {
        let result: string = String(value);
        while (result.length < length) {
            result = '0' + result;
        }
        return result;
    }

    private normalizeFileName(fileName?: string): string {
        const value: string = fileName || defaultFileName;
        return value.toLowerCase().slice(-4) === '.ics' ? value : value + '.ics';
    }

    private download(blob: Blob, fileName: string): void {
        const objectUrl: string = URL.createObjectURL(blob);
        this.objectUrls.push(objectUrl);
        const link: HTMLAnchorElement = document.createElement('a');
        link.href = objectUrl;
        link.download = fileName;
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(objectUrl);
        this.objectUrls.splice(this.objectUrls.indexOf(objectUrl), 1);
    }
}
