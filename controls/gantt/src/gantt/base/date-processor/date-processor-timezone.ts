import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { Gantt } from '../gantt';

/**
 * Timezone conversion - the base of the DateProcessor chain (no dependency on any other
 * date-processor cluster). Moved verbatim from `date-processor.ts`.
 */
export class DateProcessorTimezone {
    protected parent: Gantt;
    constructor(parent: Gantt) {
        this.parent = parent;
    }
    /**
     *
     * @param {number} seconds .
     * @param {Date} date .
     * @returns {void} .
     * @private
     */
    public setTime(seconds: number, date: Date): void {
        /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
        let hour: any = seconds / 3600;
        hour = parseInt(hour, 10);
        /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
        let min: any = (seconds - (hour * 3600)) / 60;
        min = parseInt(min, 10);
        const sec: number = seconds - (hour * 3600) - (min * 60);
        date.setHours(hour, min, sec);
    }

    /**
     * @param {Date} startDate .
     * @param {Date} endDate .
     * @param {boolean} isCheckTimeZone .
     * @returns {number} .
     */
    protected getTimeDifference(startDate: Date, endDate: Date, isCheckTimeZone?: boolean): number {
        const sDate: Date = new Date(startDate.getTime()); const eDate: Date = new Date(endDate.getTime());
        if (isCheckTimeZone) {
            this.updateDateWithTimeZone(sDate, eDate);
        }
        return eDate.getTime() - sDate.getTime();
    }

    /**
     * @param {Date} sDate .
     * @param {Date} eDate .
     * @returns {void} .
     */
    protected updateDateWithTimeZone(sDate: Date, eDate: Date): void {
        const sTZ: number = sDate.getTimezoneOffset();
        const eTZ: number = eDate.getTimezoneOffset();
        let uTZ: number; let uDate: Date;
        if (sTZ !== eTZ) {
            const standardTZ: number = new Date(new Date().getFullYear(), 0, 1).getTimezoneOffset();
            if (standardTZ !== sTZ) {
                uDate = sDate;
                uTZ = sTZ;
            } else if (standardTZ !== eTZ) {
                uDate = eDate;
                uTZ = eTZ;
            }
            if (standardTZ < 0) {
                const tzDiff: number = standardTZ - uTZ;
                uDate.setTime(uDate.getTime() + (tzDiff * 60 * 1000));
            } else if (standardTZ >= 0) {
                const tzDiff: number = uTZ - standardTZ;
                uDate.setTime(uDate.getTime() - (tzDiff * 60 * 1000));
            }
        }
    }

    /**
     *
     * @param {Date} date .
     * @returns {number} .
     */
    protected getSecondsInDecimal(date: Date): number {
        return (date.getHours() * 60 * 60) + (date.getMinutes() * 60) + date.getSeconds() + (date.getMilliseconds() / 1000);
    }

    /**
     * @param {Date} date .
     * @param {number} localOffset .
     * @param {string} timezone .
     * @returns {number} .
     * @private
     */

    public offset(date: Date, timezone: string): number {
        const localOffset: number = date.getTimezoneOffset();
        try {
            const convertedDate: Date = new Date(date.toLocaleString('en-US', { timeZone: timezone }));
            if (!isNaN(convertedDate.getTime())) {
                return ((date.getTime() - convertedDate.getTime()) / 60000) + localOffset;
            }
            return 0;
        } catch (error) {
            return 0;
        }
    }

    public remove(date: Date, timezone: string): Date {
        if (!isNullOrUndefined(date)) {
            date = this.reverse(date, timezone, date.getTimezoneOffset());
        }
        return date;
    }

    public reverse(date: Date, fromOffset: number | string, toOffset: number | string): Date {
        if (typeof fromOffset === 'string') {
            fromOffset = this.offset(date, fromOffset);
        }
        if (typeof toOffset === 'string') {
            toOffset = this.offset(date, toOffset);
        }
        const fromLocalOffset: number = date.getTimezoneOffset();
        date = new Date(date.getTime() + (fromOffset - toOffset) * 60000);
        const toLocalOffset: number = date.getTimezoneOffset();
        return new Date(date.getTime() + (toLocalOffset - fromLocalOffset) * 60000);
    }

    /**
     * @param {Date} date .
     * @param {string} timezone .
     * @returns {Date} .
     * @private
     */
    public convert(date: Date, timezone: string): Date {
        let fromOffset: number = date.getTimezoneOffset();
        let toOffset: number = this.offset(date, timezone);
        if (typeof fromOffset === 'string') {
            fromOffset = this.offset(date, fromOffset);
        }
        if (typeof toOffset === 'string') {
            toOffset = this.offset(date, toOffset);
        }
        const fromLocalOffset: number = date.getTimezoneOffset();
        date = new Date(date.getTime() + (fromOffset - toOffset) * 60000);
        const toLocalOffset: number = date.getTimezoneOffset();
        return new Date(date.getTime() + (toLocalOffset - fromLocalOffset) * 60000);
    }

    /**
     * @param {string | Date} date .
     * @param {boolean} toConvert .
     * @returns {Date} .
     * @private
     */
    public getDateFromFormat(date: string | Date, toConvert?: boolean): Date {
        let updatedDate: Date;
        if (isNullOrUndefined(date)) {
            return null;
        } else if (date instanceof Date) {
            updatedDate = new Date(date.getTime());
        } else {
            const dateObject: Date = this.parent.globalize.parseDate(date, { format: this.parent.getDateFormat(), type: 'dateTime' });
            updatedDate = isNullOrUndefined(dateObject) && !isNaN(new Date(date).getTime()) ? new Date(date) : dateObject;
        }
        const updateTimezone: boolean = this.parent.isOnAdded ? false : true;
        if (!isNullOrUndefined(this.parent.timezone) && toConvert && ((updateTimezone && this.parent.timezone) || this.parent.isLoad)) {
            const convertedDate: Date = this.convert(updatedDate, this.parent.timezone);
            return convertedDate;
        } else {
            return updatedDate;
        }
    }

    /**
     * @param {Date} date1 .
     * @param {Date} date2 .
     * @returns {number} .
     * @private
     */
    public compareDates(date1: Date, date2: Date): number {
        if (!isNullOrUndefined(date1) && !isNullOrUndefined(date2)) {
            return (date1.getTime() > date2.getTime()) ? 1 : (date1.getTime() < date2.getTime()) ? -1 : 0;
        } else if (!isNullOrUndefined(date1) && isNullOrUndefined(date2)) {
            return 1;
        } else if (isNullOrUndefined(date1) && !isNullOrUndefined(date2)) {
            return -1;
        } else {
            return null;
        }
    }
}
