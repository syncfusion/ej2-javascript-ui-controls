import * as cls from '../../base/css-constants';
import { TimelineFormat } from '../../base/interface';
import { isNullOrUndefined } from '@syncfusion/ej2-base';
import { TimelineTierFormat } from './timeline-tier-format';

/**
 * Virtual-scroll styling and infinite-timeline cell trimming. Depth 0.
 *
 * One layer of the `Timeline` class, not a collaborator. `Timeline` extends the
 * top of this chain, so every member below is part of `Timeline` at runtime.
 * See ./timeline.ts for the full chain.
 */
export abstract class TimelineVirtualScroll extends TimelineTierFormat {
    /**
     * Trims far-left (past) timeline DOM cells when the user scrolls forward (right),
     * maintaining a constant DOM window size for improved performance.
     * Only executes when enableInfiniteTimelineScroll is true and
     * enableTimelineVirtualization is false.
     *
     * @returns {void} .
     * @hidden
     */
    public trimInfiniteTimelineLeftCells(): void {
        if (!this.parent.enableInfiniteTimelineScroll) {
            return;
        }

        if (this.isInfiniteScrollTrimming) {
            return;
        }
        const hasTopTier: boolean = this.parent.timelineModule.topTier !== 'None' && this.topTierCollection.length > 0;
        const scrollElement: HTMLElement = this.parent.ganttChartModule.scrollElement;
        if (!scrollElement) {
            return;
        }

        const scrollLeft: number = scrollElement.scrollLeft;
        const clientWidth: number = scrollElement.clientWidth;

        // leftPadding: hidden scrollable space to the left of the current viewport
        const absScrollLeft: number = this.parent.enableRtl ? Math.abs(scrollLeft) : scrollLeft;
        const leftPadding: number = absScrollLeft;

        // Only trim when left-side padding exceeds 2x viewport widths
        const trimThreshold: number = clientWidth;
        if (leftPadding <= trimThreshold) {
            return;
        }

        // Target: remove enough cells so leftPadding approaches trimThreshold
        const targetRemoveWidth: number = leftPadding - trimThreshold;
        let removedStartDate: Date;
        let topAccumulatedWidth: number = 0;
        // When topTier unit is 'None', only bottom tier is rendered.
        // Trim based on bottomTierCollection to keep DOM and date-range in sync.
        if (!hasTopTier) {
            let removeBottomTierCount: number = 0;
            const bottomLen: number = this.bottomTierCollection.length;
            for (let i: number = 0; i < bottomLen; i++) {
                const cellWidth: number = this.bottomTierCollection[i as number].width;
                if (topAccumulatedWidth + cellWidth <= targetRemoveWidth) {
                    topAccumulatedWidth += cellWidth;
                    removeBottomTierCount++;
                } else {
                    break;
                }
            }

            const minKeepBottomTier: number = 3;
            if (removeBottomTierCount === 0 || (bottomLen - removeBottomTierCount) < minKeepBottomTier) {
                return;
            }

            this.isInfiniteScrollTrimming = true;

            const removedBottomCells: TimelineFormat[] = this.bottomTierCollection.slice(0, removeBottomTierCount);
            const removedBottomEndDate: Date = removedBottomCells[removeBottomTierCount - 1].endDate;

            // Splice bottom-tier collection in sync with DOM
            this.bottomTierCollection.splice(0, removeBottomTierCount);

            // Update timeline start date
            removedStartDate = new Date(removedBottomEndDate.getTime());
        } else {
            // Determine removal boundary aligned to top-tier cell edges.
            // Walk topTierCollection from the start; accumulate cell widths until
            // adding the next cell would exceed targetRemoveWidth.
            let removeTopTierCount: number = 0;
            const topLen: number = this.topTierCollection.length;
            for (let i: number = 0; i < topLen; i++) {
                const cellWidth: number = this.topTierCollection[i as number].width;
                if (topAccumulatedWidth + cellWidth <= targetRemoveWidth) {
                    topAccumulatedWidth += cellWidth;
                    removeTopTierCount++;
                } else {
                    break;
                }
            }

            // Must keep at least 3 top-tier cells to ensure timeline is always visible
            const minKeepTopTier: number = 3;
            if (removeTopTierCount === 0 || (topLen - removeTopTierCount) < minKeepTopTier) {
                return;
            }

            this.isInfiniteScrollTrimming = true;

            // Collect the top-tier cells to remove (leftmost N cells).
            // New cloneTimelineStartDate = endDate of last removed top-tier cell.
            const removedTopCells: TimelineFormat[] = this.topTierCollection.slice(0, removeTopTierCount);
            const removedTopStartDate: Date = removedTopCells[removeTopTierCount - 1].endDate;

            // Splice collections in sync with DOM
            this.topTierCollection.splice(0, removeTopTierCount);
            // Update timeline start date
            removedStartDate = new Date(removedTopStartDate.getTime());
        }
        if (removedStartDate < this.parent.timelineModule.initialTimelineStartDate) {
            this.parent.cloneTimelineStartDate = removedStartDate;
            if (this.parent.enableRtl) {
                // In RTL, scrollLeft is typically negative. When trimming left cells,
                // move the scroll position toward 0 so the visible time range stays in sync.
                scrollElement.scrollLeft = Math.min(0, scrollLeft + topAccumulatedWidth);
            } else {
                scrollElement.scrollLeft = Math.max(0, scrollLeft - topAccumulatedWidth);
            }
        } else {
            this.parent.cloneTimelineStartDate = this.parent.timelineModule.initialTimelineStartDate;
        }

        this.parent.updateTimelineDates(this.parent.cloneTimelineStartDate, this.parent.cloneTimelineEndDate, false);
        this.isInfiniteScrollTrimming = false;
    }

    /**
     * Trims far-right (future) timeline DOM cells when the user scrolls backward (left),
     * maintaining a constant DOM window size for improved performance.
     * Only executes when enableInfiniteTimelineScroll is true and
     * enableTimelineVirtualization is false.
     *
     * @returns {void} .
     * @hidden
     */
    public trimInfiniteTimelineRightCells(): void {
        if (!this.parent.enableInfiniteTimelineScroll) {
            return;
        }
        if (this.isInfiniteScrollTrimming) {
            return;
        }
        const hasTopTier: boolean = this.parent.timelineModule.topTier !== 'None' && this.topTierCollection.length > 0;
        const scrollElement: HTMLElement = this.parent.ganttChartModule.scrollElement;
        if (!scrollElement) {
            return;
        }

        const scrollLeft: number = scrollElement.scrollLeft;
        const scrollWidth: number = scrollElement.scrollWidth;
        const clientWidth: number = scrollElement.clientWidth;

        // rightPadding: hidden scrollable space to the right of the current viewport
        const absScrollLeft: number = this.parent.enableRtl ? Math.abs(scrollLeft) : scrollLeft;
        const rightPadding: number = scrollWidth - absScrollLeft - clientWidth;

        // Only trim when right-side padding exceeds 2x viewport widths
        const trimThreshold: number = clientWidth;
        if (rightPadding <= trimThreshold) {
            return;
        }
        // Target: remove enough cells so rightPadding approaches trimThreshold
        const targetRemoveWidth: number = rightPadding - trimThreshold;
        let removedEndDate: Date;
        // When topTier unit is 'None', only bottom tier is rendered.
        // Trim based on bottomTierCollection to keep DOM and date-range in sync.
        if (!hasTopTier) {
            let accumulatedWidth: number = 0;
            let removeBottomTierCount: number = 0;
            const bottomLen: number = this.bottomTierCollection.length;
            for (let i: number = bottomLen - 1; i >= 0; i--) {
                const cellWidth: number = this.bottomTierCollection[i as number].width;
                if (accumulatedWidth + cellWidth <= targetRemoveWidth) {
                    accumulatedWidth += cellWidth;
                    removeBottomTierCount++;
                } else {
                    break;
                }
            }

            const minKeepBottomTier: number = 3;
            if (removeBottomTierCount === 0 || (bottomLen - removeBottomTierCount) < minKeepBottomTier) {
                return;
            }

            this.isInfiniteScrollTrimming = true;

            const removeBottomStartIndex: number = bottomLen - removeBottomTierCount;
            const removedBottomCells: TimelineFormat[] = this.bottomTierCollection.slice(removeBottomStartIndex);
            const removedBottomStartDate: Date = removedBottomCells[0].startDate;

            // Splice bottom-tier collection in sync with DOM
            this.bottomTierCollection.splice(removeBottomStartIndex, removeBottomTierCount);
            removedEndDate = new Date(removedBottomStartDate.getTime());
        } else {
            // Determine removal boundary aligned to top-tier cell edges.
            // Walk topTierCollection from the end; accumulate cell widths until
            // adding the next cell would exceed targetRemoveWidth.
            let accumulatedWidth: number = 0;
            let removeTopTierCount: number = 0;
            const topLen: number = this.topTierCollection.length;
            for (let i: number = topLen - 1; i >= 0; i--) {
                const cellWidth: number = this.topTierCollection[i as number].width;
                if (accumulatedWidth + cellWidth <= targetRemoveWidth) {
                    accumulatedWidth += cellWidth;
                    removeTopTierCount++;
                } else {
                    break;
                }
            }

            // Must keep at least 3 top-tier cells to ensure timeline is always visible
            const minKeepTopTier: number = 3;
            if (removeTopTierCount === 0 || (topLen - removeTopTierCount) < minKeepTopTier) {
                return;
            }
            this.isInfiniteScrollTrimming = true;
            // Collect the top-tier cells to remove (rightmost N cells).
            // New cloneTimelineEndDate = startDate of first removed top-tier cell.
            const removeTopStartIndex: number = topLen - removeTopTierCount;
            const removedTopCells: TimelineFormat[] = this.topTierCollection.slice(removeTopStartIndex);
            const removedTopEndDate: Date = removedTopCells[0].startDate;
            this.topTierCollection.splice(removeTopStartIndex, removeTopTierCount);
            removedEndDate = new Date(removedTopEndDate.getTime());
        }
        if (removedEndDate < this.parent.timelineModule.initialTimelineEndDate) {
            this.parent.cloneTimelineEndDate = this.parent.timelineModule.initialTimelineEndDate;
        } else {
            this.parent.cloneTimelineEndDate = removedEndDate;
        }
        this.parent.updateTimelineDates(this.parent.cloneTimelineStartDate, this.parent.cloneTimelineEndDate, false);
        this.isInfiniteScrollTrimming = false;
    }

    public timelineVirtualizationStyles(): void {
        let translateXValue: number = 0;
        const translateYValue: number = 0;
        const trackWidth: number = this.wholeTimelineWidth;
        if (this.parent.enableTimelineVirtualization) {
            //e-content styles updating
            translateXValue = (this.parent.enableTimelineVirtualization &&
                !isNullOrUndefined(this.parent.ganttChartModule.scrollObject.element.scrollLeft)
                && this.parent.ganttChartModule.scrollObject.element.scrollLeft !== 0) ?
                this.parent.ganttChartModule.scrollObject.getTimelineLeft() : 0;
            if (this.parent.enableRtl) {
                translateXValue = -(translateXValue);
            }
            const contentVirtualTable: HTMLElement = this.parent.element.querySelectorAll('.e-chart-scroll-container')[0].querySelector('.e-virtualtable');
            if (!this.parent.undoRedoModule || (this.parent.undoRedoModule && !this.parent.undoRedoModule['isZoomingUndoRedoProgress'])) {
                contentVirtualTable.style.transform = `translate3d(${translateXValue}px, ${translateYValue}px, 0px) translateZ(0)`;
            }
            const contentVirtualTrack: HTMLElement = this.parent.element.querySelectorAll('.e-chart-scroll-container')[0].querySelector('.e-virtualtrack');
            contentVirtualTrack.style.position = 'relative';
            contentVirtualTrack.style.width = trackWidth + 'px';
            //timeline styles updating
            if (this.parent.ganttChartModule.scrollObject['isSetScrollLeft']) {
                const virtualTableStylesT: HTMLElement = this.parent.element.querySelectorAll('.e-timeline-header-table-container')[0].querySelector('.e-virtualtable');
                let virtualTableStylesB: HTMLElement;
                if (!isNullOrUndefined(this.parent.element.querySelectorAll('.e-timeline-header-table-container')[1])) {
                    virtualTableStylesB = this.parent.element.querySelectorAll('.e-timeline-header-table-container')[1].querySelector('.e-virtualtable');
                }
                virtualTableStylesT.style.transform = `translate(${translateXValue}px, ${translateYValue}px)`;
                if (!isNullOrUndefined(virtualTableStylesB)) {
                    virtualTableStylesB.style.transform = `translate(${translateXValue}px, ${translateYValue}px)`;
                }
            }
            const virtualTrackStylesT: HTMLElement = this.parent.element.querySelectorAll('.e-timeline-header-table-container')[0].querySelector('.e-virtualtrack');
            let virtualTrackStylesB: HTMLElement;
            if (!isNullOrUndefined(this.parent.element.querySelectorAll('.e-timeline-header-table-container')[1])) {
                virtualTrackStylesB = this.parent.element.querySelectorAll('.e-timeline-header-table-container')[1].querySelector('.e-virtualtrack');
            }
            if (!isNullOrUndefined(virtualTrackStylesB)) {
                virtualTrackStylesB.style.position = 'relative';
                virtualTrackStylesB.style.width = trackWidth + 'px';
            }
            virtualTrackStylesT.style.position = 'relative';
            virtualTrackStylesT.style.width = trackWidth + 'px';
            //dependency viewer styles updating
            const dependencyViewer: Element = this.parent.connectorLineModule.svgObject;
            dependencyViewer['style'].width = trackWidth + 'px';
            // timeline header container width updating
            const timelineHeader: HTMLElement = this.parent.element.querySelector('.' + cls.timelineHeaderContainer);
            timelineHeader['style'].width = 'calc(100% - ' + 17 + 'px)';
            if (this.parent.timelineModule.isZooming || this.parent.timelineModule.isZoomToFit) {
                this.parent.ganttChartModule.scrollElement.scrollLeft = 0;
                this.isZoomingAction = true;
                this.parent.ganttChartModule.scrollObject.updateChartElementStyles();
            }
        }
    }
}
