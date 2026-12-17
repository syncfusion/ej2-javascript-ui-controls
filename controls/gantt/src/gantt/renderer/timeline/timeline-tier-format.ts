import { ITimelineFormatter, ZoomTimelineSettings } from '../../base/interface';
import { extend, getValue } from '@syncfusion/ej2-base';
import { TimelineCellWidth } from './timeline-cell-width';

/**
 * Top/bottom tier cell format strings and tier-count validation. Depth 0.
 *
 * One layer of the `Timeline` class, not a collaborator. `Timeline` extends the
 * top of this chain, so every member below is part of `Timeline` at runtime.
 * See ./timeline.ts for the full chain.
 */
export abstract class TimelineTierFormat extends TimelineCellWidth {
    /**
     * To validate bottom tier count.
     *
     * @param {string} mode .
     * @param {number} tierCount .
     * @returns {number} .
     * @private
     */
    protected validateBottomTierCount(mode: string, tierCount: number): number {
        let count: number;
        switch (mode) {
        case 'Year':
            count = tierCount <= this.customTimelineSettings.topTier.count ?
                tierCount : this.customTimelineSettings.topTier.count;
            break;
        case 'Month':
            count = this.topTier === 'Year' ? tierCount <= (this.customTimelineSettings.topTier.count * 12) ?
                tierCount : (this.customTimelineSettings.topTier.count * 12) :
                tierCount <= this.customTimelineSettings.topTier.count ?
                    tierCount : this.customTimelineSettings.topTier.count;
            break;
        case 'Week':
            count = this.topTier === 'Year' ? tierCount <= (this.customTimelineSettings.topTier.count * (12 * 4)) ?
                tierCount : (this.customTimelineSettings.topTier.count * (12 * 4)) :
                this.topTier === 'Month' ? tierCount <= (this.customTimelineSettings.topTier.count * 4) ?
                    tierCount : (this.customTimelineSettings.topTier.count * 4) :
                    tierCount <= this.customTimelineSettings.topTier.count ?
                        tierCount : this.customTimelineSettings.topTier.count;
            break;
        case 'Day':
            count = this.topTier === 'Year' ? tierCount <= (this.customTimelineSettings.topTier.count * (12 * 28)) ?
                tierCount : (this.customTimelineSettings.topTier.count * (12 * 28)) :
                this.topTier === 'Month' ? tierCount <= (this.customTimelineSettings.topTier.count * 28) ?
                    tierCount : (this.customTimelineSettings.topTier.count * 28) :
                    this.topTier === 'Week' ? tierCount <= (this.customTimelineSettings.topTier.count * 7) ?
                        tierCount : (this.customTimelineSettings.topTier.count * 7) :
                        tierCount <= this.customTimelineSettings.topTier.count ? tierCount : this.customTimelineSettings.topTier.count;
            break;
        case 'Hour':
            count = this.topTier === 'Year' ? tierCount <= (this.customTimelineSettings.topTier.count * (12 * 28 * 24)) ?
                tierCount : (this.customTimelineSettings.topTier.count * (12 * 28 * 24)) :
                this.topTier === 'Month' ? tierCount <= (this.customTimelineSettings.topTier.count * (28 * 24)) ?
                    tierCount : (this.customTimelineSettings.topTier.count * (28 * 24)) :
                    this.topTier === 'Week' ? tierCount <= (this.customTimelineSettings.topTier.count * 7 * 24) ?
                        tierCount : (this.customTimelineSettings.topTier.count * 7 * 24) :
                        this.topTier === 'Day' ? tierCount <= (this.customTimelineSettings.topTier.count * 24) ?
                            tierCount : (this.customTimelineSettings.topTier.count * 24) :
                            tierCount <= this.customTimelineSettings.topTier.count ?
                                tierCount : this.customTimelineSettings.topTier.count;
            break;
        case 'Minutes':
            count = this.topTier === 'Year' ? tierCount <= (this.customTimelineSettings.topTier.count * (12 * 28 * 24 * 60)) ?
                tierCount : (this.customTimelineSettings.topTier.count * (12 * 28 * 24 * 60)) :
                this.topTier === 'Month' ? tierCount <= (this.customTimelineSettings.topTier.count * (28 * 24 * 60)) ?
                    tierCount : (this.customTimelineSettings.topTier.count * (28 * 24 * 60)) :
                    this.topTier === 'Week' ? tierCount <= (this.customTimelineSettings.topTier.count * 7 * 24 * 60) ?
                        tierCount : (this.customTimelineSettings.topTier.count * 7 * 24 * 60) :
                        this.topTier === 'Day' ? tierCount <= (this.customTimelineSettings.topTier.count * 24 * 60) ?
                            tierCount : (this.customTimelineSettings.topTier.count * 24 * 60) :
                            this.topTier === 'Hour' ? tierCount <= (this.customTimelineSettings.topTier.count * 60) ?
                                tierCount : (this.customTimelineSettings.topTier.count * 60) :
                                tierCount <= this.customTimelineSettings.topTier.count ?
                                    tierCount : this.customTimelineSettings.topTier.count;
            break;
        }
        return count;
    }

    protected updateHourInFormat(
        dayFormat: string,
        formattedDate: string,
        newHour: number
    ): { hasHour: boolean, hourIndex?: number, updatedFormat: string } {
        const hour12Pattern: RegExp = /(h{1,2})/; // Matches 'h' or 'hh'
        const hour24Pattern: RegExp = /(H{1,2})/; // Matches 'H' or 'HH'
        const hourMatch: RegExpMatchArray = dayFormat.match(hour12Pattern) || dayFormat.match(hour24Pattern);
        if (!hourMatch) {
            // No hour format found
            return { hasHour: false, updatedFormat: formattedDate };
        }
        const hourFormat: string = hourMatch[0]; // Get the hour format string
        const formatParts: string[] = dayFormat.split(/[\s,:]+/);
        const dateParts: string[] = formattedDate.split(/[\s,:]+/);
        const hourIndex: number = formatParts.findIndex((part: string) => part.includes('h') || part.includes('H'));
        if (hourIndex === -1 || hourIndex >= dateParts.length) {
            return { hasHour: false, updatedFormat: formattedDate };
        }
        function padWithZeros(num: number, length: number): string {
            let numStr: string = String(num);
            while (numStr.length < length) {
                numStr = '0' + numStr;
            }
            return numStr;
        }
        const formattedHour: string = padWithZeros(newHour, hourFormat.length);
        dateParts[hourIndex as number] = formattedHour;
        const updatedDate: string = dateParts.join(' ');
        return { hasHour: true, hourIndex, updatedFormat: updatedDate };
    }

    /**
     * To validate timeline tier format.
     *
     * @param {string} mode .
     * @param {string} format .
     * @returns {string} .
     * @private
     */
    protected validateFormat(mode: string, format: string): string {
        let tierFormat: string;
        switch (mode) {
        case 'Week':
            tierFormat = !format ? 'MMM dd, yyyy' : format;
            break;
        case 'Day':
        case 'None':
            tierFormat = !format ? '' : format;
            break;
        case 'Hour':
            tierFormat = !format ? 'H' : format;
            break;
        case 'Month':
            tierFormat = !format ? 'MMM yyyy' : format;
            break;
        case 'Year':
            tierFormat = !format ? 'yyyy' : format;
            break;
        case 'Minutes':
            tierFormat = !format ? 'm' : format;
            break;
        }
        return tierFormat;
    }

    /**
     * Custom Formatting.
     *
     * @param {Date} date .
     * @param {string} format .
     * @param {string} tier .
     * @param {string} mode .
     * @param {string | ITimelineFormatter} formatter .
     * @returns {string} .
     * @private
     */
    protected customFormat(date: Date, format: string, tier: string, mode: string, formatter: string | ITimelineFormatter): string {
        formatter = (typeof formatter === 'string' ? getValue(formatter, window) as ITimelineFormatter : formatter);
        return formatter(date, format, tier, mode);
    }

    /**
     * To perform extend operation.
     *
     * @param {object} cloneObj .
     * @param {string[]} propertyCollection .
     * @param {object} innerProperty .
     * @returns {object} .
     * @private
     */
    public extendFunction(cloneObj: Object, propertyCollection: string[], innerProperty?: Object): Object {
        const tempObj: Object = {};
        for (let index: number = 0; index < propertyCollection.length; index++) {
            tempObj[propertyCollection[index as number]] = cloneObj[propertyCollection[index as number]];
        }
        if (innerProperty) {
            Object.keys(innerProperty).forEach((key: string) => {
                tempObj[key as string] = this.extendFunction(cloneObj[key as string], innerProperty[key as string], null);
            });
        }
        return tempObj;
    }

    /**
     * Getting closest zooimg level.
     *
     * @param {string} unit .
     * @param {string} closetUnit .
     * @param {boolean} isCont .
     * @returns {string} .
     * @private
     */
    protected getClosestUnit(unit: string, closetUnit: string, isCont: boolean): string {
        const bottomTierUnits: string[] = ['Year', 'Month', 'Week', 'Day', 'Hour', 'Minutes'];
        const index: number = bottomTierUnits.indexOf(unit);
        if (index === 0) {
            isCont = true;
        }
        if (this.isZoomIn || isCont) {
            unit = bottomTierUnits[index + 1];
        } else {
            unit = bottomTierUnits[index - 1];

        }
        const sameUnitLevels: ZoomTimelineSettings[] = this.parent.zoomingLevels.filter((tempLevel: ZoomTimelineSettings) => {
            return tempLevel.bottomTier.unit === unit;
        });
        if (sameUnitLevels.length === 0) {
            if (unit === 'Year') {
                isCont = true;
            }
            closetUnit = unit;
            return this.getClosestUnit(unit, closetUnit, isCont);
        } else {
            return unit;
        }


    }
}
