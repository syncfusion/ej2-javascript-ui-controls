import { ShapePathGenerator } from './geometry';

export class RectanglePathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        return `M 0 0 L ${width} 0 L ${width} ${height} L 0 ${height} Z`;
    }
}

export class RoundedRectanglePathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const cornerRadius: number = Math.min(width, height) * 0.25;
        const clampedRadius: number = Math.min(cornerRadius, Math.min(width, height) / 2);
        return `M ${clampedRadius} 0 
                H ${width - clampedRadius} 
                A ${clampedRadius} ${clampedRadius} 0 0 1 ${width} ${clampedRadius} 
                V ${height - clampedRadius} 
                A ${clampedRadius} ${clampedRadius} 0 0 1 ${width - clampedRadius} ${height} 
                H ${clampedRadius} 
                A ${clampedRadius} ${clampedRadius} 0 0 1 0 ${height - clampedRadius} 
                V ${clampedRadius} 
                A ${clampedRadius} ${clampedRadius} 0 0 1 ${clampedRadius} 0 
                Z`;
    }
}

export class SnipSingleCornerRectanglePathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const snipSize: number = Math.min(width, height) * 0.25;
        const clampedSnip: number = Math.min(snipSize, Math.min(width, height) / 2);
        return `M 0 0 
                L ${width - clampedSnip} 0 
                L ${width} ${clampedSnip} 
                L ${width} ${height} 
                L 0 ${height} 
                L 0 0 
                Z`;
    }
}

export class SnipSameSideCornerRectanglePathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const snipSize: number = Math.min(width, height) * 0.25;
        const clampedSnip: number = Math.min(snipSize, Math.min(width, height) / 2);
        return `M ${clampedSnip} 0 
                L ${width - clampedSnip} 0 
                L ${width} ${clampedSnip} 
                L ${width} ${height} 
                L 0 ${height} 
                L 0 ${clampedSnip} 
                Z`;
    }
}

export class SnipDiagonalCornerRectanglePathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const snipSize: number = Math.min(width, height) * 0.25;
        const clampedSnip: number = Math.min(snipSize, Math.min(width, height) / 2);
        return `M 0 0 
                L ${width - clampedSnip} 0 
                L ${width} ${clampedSnip} 
                L ${width} ${height} 
                L ${clampedSnip} ${height} 
                L 0 ${height - clampedSnip} 
                L 0 0 
                Z`;
    }
}

export class SnipAndRoundSingleCornerRectanglePathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const cornerSize: number = Math.min(width, height) * 0.25;
        const clampedSize: number = Math.min(cornerSize, Math.min(width, height) / 2);
        return `M ${clampedSize} 0 
                H ${width - clampedSize} 
                L ${width} ${clampedSize} 
                L ${width} ${height} 
                L 0 ${height} 
                L 0 ${clampedSize} 
                A ${clampedSize} ${clampedSize} 0 0 1 ${clampedSize} 0 
                Z`;
    }
}

export class RoundSingleCornerRectanglePathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const cornerRadius: number = Math.min(width, height) * 0.25;
        const clampedRadius: number = Math.min(cornerRadius, Math.min(width, height) / 2);
        return `M 0 0 
                H ${width - clampedRadius} 
                A ${clampedRadius} ${clampedRadius} 0 0 1 ${width} ${clampedRadius} 
                V ${height} 
                H 0 
                Z`;
    }
}

export class RoundSameSideCornerRectanglePathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const cornerRadius: number = Math.min(width, height) * 0.25;
        const clampedRadius: number = Math.min(cornerRadius, Math.min(width, height) / 2);
        return `M ${clampedRadius} 0 
                H ${width - clampedRadius} 
                A ${clampedRadius} ${clampedRadius} 0 0 1 ${width} ${clampedRadius} 
                V ${height} 
                H 0 
                V ${clampedRadius} 
                A ${clampedRadius} ${clampedRadius} 0 0 1 ${clampedRadius} 0 
                Z`;
    }
}

export class RoundDiagonalCornerRectanglePathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const cornerRadius: number = Math.min(width, height) * 0.25;
        const clampedRadius: number = Math.min(cornerRadius, Math.min(width, height) / 2);
        return `M 0 0 
                H ${width - clampedRadius} 
                A ${clampedRadius} ${clampedRadius} 0 0 1 ${width} ${clampedRadius} 
                V ${height} 
                H ${clampedRadius} 
                A ${clampedRadius} ${clampedRadius} 0 0 1 0 ${height - clampedRadius} 
                V 0 
                Z`;
    }
}

export class EllipsePathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const centerX: number = width / 2;
        const centerY: number = height / 2;
        const radiusX: number = width / 2;
        const radiusY: number = height / 2;
        return `M ${centerX} ${centerY - radiusY} 
                A ${radiusX} ${radiusY} 0 1 1 ${centerX} ${centerY + radiusY} 
                A ${radiusX} ${radiusY} 0 1 1 ${centerX} ${centerY - radiusY} 
                Z`;
    }
}

export class DiamondPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const centerX: number = width / 2;
        const centerY: number = height / 2;
        return `M ${centerX} 0
                L ${width} ${centerY} 
                L ${centerX} ${height} 
                L 0 ${centerY} 
                Z`;
    }
}
export class ParallelogramPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const skew: number = width * 0.25;
        return `M ${skew} ${height}
                L 0 0 
                L ${width - skew} 0 
                L ${width} ${height} 
                Z`;
    }
}
export class TrapezoidPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const topWidthRatio: number = 0.5;
        const topWidth: number = width * topWidthRatio;
        const offsetX: number = (width - topWidth) / 2;
        return `M ${offsetX} 0
                L ${offsetX + topWidth} 0 
                L ${width} ${height} 
                L 0 ${height} 
                Z`;
    }
}
export class PentagonPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        let path: string = '';
        const sides: number = 5;
        for (let i: number = 0; i < sides; i++) {
            const angle: number = (Math.PI / 2) + (2 * Math.PI * i / sides);
            const x: number = (width / 2) + (width / 2) * Math.cos(angle);
            const y: number = (height / 2) + (height / 2) * Math.sin(angle);
            path += i === 0 ? `M ${x} ${y} ` : `L ${x} ${y} `;
        }
        path += 'Z';
        return path;
    }
}
export class HexagonPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        let path: string = '';
        const sides: number = 6;
        for (let i: number = 0; i < sides; i++) {
            const angle: number = (Math.PI / 2) + (2 * Math.PI * i / sides);
            const x: number = (width / 2) + (width / 2) * Math.cos(angle);
            const y: number = (height / 2) + (height / 2) * Math.sin(angle);
            path += i === 0 ? `M ${x} ${y} ` : `L ${x} ${y} `;
        }
        path += 'Z';
        return path;
    }
}
export class HeptagonPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        let path: string = '';
        const sides: number = 7;
        for (let i: number = 0; i < sides; i++) {
            const angle: number = (Math.PI / 2) + (2 * Math.PI * i / sides);
            const x: number = (width / 2) + (width / 2) * Math.cos(angle);
            const y: number = (height / 2) + (height / 2) * Math.sin(angle);
            path += i === 0 ? `M ${x} ${y} ` : `L ${x} ${y} `;
        }
        path += 'Z';
        return path;
    }
}
export class OctagonPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        let path: string = '';
        const sides: number = 8;
        for (let i: number = 0; i < sides; i++) {
            const angle: number = (Math.PI / 2) + (2 * Math.PI * i / sides);
            const x: number = (width / 2) + (width / 2) * Math.cos(angle);
            const y: number = (height / 2) + (height / 2) * Math.sin(angle);
            path += i === 0 ? `M ${x} ${y} ` : `L ${x} ${y} `;
        }
        path += 'Z';
        return path;
    }
}
export class DecagonPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        let path: string = '';
        const sides: number = 10;
        for (let i: number = 0; i < sides; i++) {
            const angle: number = (Math.PI / 2) + (2 * Math.PI * i / sides);
            const x: number = (width / 2) + (width / 2) * Math.cos(angle);
            const y: number = (height / 2) + (height / 2) * Math.sin(angle);
            path += i === 0 ? `M ${x} ${y} ` : `L ${x} ${y} `;
        }
        path += 'Z';
        return path;
    }
}
export class DodecagonPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        let path: string = '';
        const sides: number = 12;
        for (let i: number = 0; i < sides; i++) {
            const angle: number = (Math.PI / 2) + (2 * Math.PI * i / sides);
            const x: number = (width / 2) + (width / 2) * Math.cos(angle);
            const y: number = (height / 2) + (height / 2) * Math.sin(angle);
            path += i === 0 ? `M ${x} ${y} ` : `L ${x} ${y} `;
        }
        path += 'Z';
        return path;
    }
}
export class FramePathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const frameWidthRatio: number = 0.25;
        const frameWidth: number = Math.min(width, height) * frameWidthRatio;
        let path: string = `M 0 0
                            L ${width} 0 
                            L ${width} ${height} 
                            L 0 ${height} 
                            L 0 0 
                            Z `;
        path += `M ${frameWidth} ${frameWidth}
                 L ${frameWidth} ${height - frameWidth} 
                 L ${width - frameWidth} ${height - frameWidth} 
                 L ${width - frameWidth} ${frameWidth} 
                 L ${frameWidth} ${frameWidth} 
                 Z`;
        return path;
    }
}
export class HalfFramePathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const frameRatio: number = 0.25;
        const frameWidth: number = Math.min(width, height) * frameRatio;
        return `
            M 0 ${height}
            L 0 0
            L ${width} 0
            L ${width - frameWidth} ${frameWidth}
            L ${frameWidth} ${frameWidth}
            L ${frameWidth} ${height - frameWidth}
            Z
        `;
    }
}
export class PiePathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const cx: number = width / 2;
        const cy: number = height / 2;
        return `
            M ${cx} ${cy}
            L ${cx} 0
            A ${width / 2} ${height / 2} 0 1 0 ${width} ${cy}
            Z
        `;
    }
}
export class TeardropPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const cx: number = width / 2;
        const cy: number = height / 2;
        return `
            M ${cx} 0
            L ${width} 0
            L ${width} ${cy}
            A ${width / 2} ${height / 2}
              0 1 1
              ${cx} 0
            Z
        `;
    }
}
export class ChordPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const minX: number = 0.756358;
        const maxX: number = 13.125;
        const minY: number = 0.875;
        const maxY: number = 13.2436;
        const x: (value: number) => number = (value: number): number =>
            ((value - minX) / (maxX - minX)) * width;
        const y: (value: number) => number = (value: number): number =>
            ((value - minY) / (maxY - minY)) * height;
        return `
            M ${x(7)} ${y(0.875)}

            C ${x(5.78859)} ${y(0.875)}
              ${x(4.60439)} ${y(1.23423)}
              ${x(3.59713)} ${y(1.90725)}

            C ${x(2.58988)} ${y(2.58027)}
              ${x(1.80483)} ${y(3.53687)}
              ${x(1.34124)} ${y(4.65606)}

            C ${x(0.877654)} ${y(5.77526)}
              ${x(0.756358)} ${y(7.00679)}
              ${x(0.992693)} ${y(8.19493)}

            C ${x(1.22903)} ${y(9.38306)}
              ${x(1.81238)} ${y(10.4744)}
              ${x(2.66897)} ${y(11.331)}

            C ${x(3.52557)} ${y(12.1876)}
              ${x(4.61694)} ${y(12.771)}
              ${x(5.80507)} ${y(13.0073)}

            C ${x(6.99321)} ${y(13.2436)}
              ${x(8.22474)} ${y(13.1223)}
              ${x(9.34394)} ${y(12.6588)}

            C ${x(10.4631)} ${y(12.1952)}
              ${x(11.4197)} ${y(11.4101)}
              ${x(12.0928)} ${y(10.4029)}

            C ${x(12.7658)} ${y(9.39562)}
              ${x(13.125)} ${y(8.21144)}
              ${x(13.125)} ${y(7)}
            Z
        `;
    }
}
export class CrossPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const w: number = width;
        const h: number = height;
        return `
            M ${w * 0.35} 0
            L ${w * 0.65} 0
            L ${w * 0.65} ${h * 0.35}
            L ${w} ${h * 0.35}
            L ${w} ${h * 0.65}
            L ${w * 0.65} ${h * 0.65}
            L ${w * 0.65} ${h}
            L ${w * 0.35} ${h}
            L ${w * 0.35} ${h * 0.65}
            L 0 ${h * 0.65}
            L 0 ${h * 0.35}
            L ${w * 0.35} ${h * 0.35}
            Z
        `;
    }
}
export class HollowCirclePathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const cx: number = width / 2;
        const cy: number = height / 2;
        const outerRx: number = width / 2;
        const outerRy: number = height / 2;
        const thickness: number =
            Math.min(width, height) * 0.24;
        const innerRx: number =
            outerRx - thickness;
        const innerRy: number =
            outerRy - thickness;
        return `
            M ${cx} 0
            A ${outerRx} ${outerRy} 0 1 0 ${cx} ${height}
            A ${outerRx} ${outerRy} 0 1 0 ${cx} 0

            M ${cx} ${cy - innerRy}
            A ${innerRx} ${innerRy} 0 1 1 ${cx} ${cy + innerRy}
            A ${innerRx} ${innerRy} 0 1 1 ${cx} ${cy - innerRy}
            Z
        `;
    }
}
export class HeartPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        return `
            M ${width / 2} ${height}
            C ${width * 1.1} ${height * 0.5},
              ${width * 0.9} 0,
              ${width / 2} ${height * 0.3}
            C ${width * 0.1} 0,
              ${-width * 0.1} ${height * 0.5},
              ${width / 2} ${height}
            Z
        `;
    }
}
export class RightArrowPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const base: number = Math.min(width, height);
        const shaft: number = base * 0.3;
        const head: number = base * 0.5;
        const center: number = height / 2;
        return `
            M 0 ${center - shaft}
            L ${width - head} ${center - shaft}
            L ${width - head} 0
            L ${width} ${center}
            L ${width - head} ${height}
            L ${width - head} ${center + shaft}
            L 0 ${center + shaft}
            Z
        `;
    }
}
export class LeftArrowPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const base: number = Math.min(width, height);
        const shaft: number = base * 0.3;
        const head: number = base * 0.5;
        const center: number = height / 2;
        return `
            M ${head} 0
            L ${head} ${center - shaft}
            L ${width} ${center - shaft}
            L ${width} ${center + shaft}
            L ${head} ${center + shaft}
            L ${head} ${height}
            L 0 ${center}
            Z
        `;
    }
}
export class UpArrowPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const base: number = Math.min(width, height);
        const shaft: number = base * 0.3;
        const head: number = base * 0.5;
        const center: number = width / 2;
        return `
            M ${center} 0
            L ${width} ${head}
            L ${center + shaft} ${head}
            L ${center + shaft} ${height}
            L ${center - shaft} ${height}
            L ${center - shaft} ${head}
            L 0 ${head}
            Z
        `;
    }
}
export class DownArrowPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const base: number = Math.min(width, height);
        const shaft: number = base * 0.3;
        const head: number = base * 0.5;
        const center: number = width / 2;
        return `
            M ${center - shaft} 0
            L ${center + shaft} 0
            L ${center + shaft} ${height - head}
            L ${width} ${height - head}
            L ${center} ${height}
            L 0 ${height - head}
            L ${center - shaft} ${height - head}
            Z
        `;
    }
}
export class LeftRightArrowPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const base: number = Math.min(width, height);
        const head: number = base * 0.5;
        const shaft: number = base * 0.25;
        const center: number = height / 2;
        return `
            M 0 ${center}
            L ${head} 0
            L ${head} ${center - shaft}
            L ${width - head} ${center - shaft}
            L ${width - head} 0
            L ${width} ${center}
            L ${width - head} ${height}
            L ${width - head} ${center + shaft}
            L ${head} ${center + shaft}
            L ${head} ${height}
            Z
        `;
    }
}
export class UpDownArrowPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const base: number = Math.min(width, height);
        const head: number = base * 0.5;
        const shaft: number = base * 0.25;
        const center: number = width / 2;
        return `
            M ${center} 0
            L ${width} ${head}
            L ${center + shaft} ${head}
            L ${center + shaft} ${height - head}
            L ${width} ${height - head}
            L ${center} ${height}
            L 0 ${height - head}
            L ${center - shaft} ${height - head}
            L ${center - shaft} ${head}
            L 0 ${head}
            Z
        `;
    }
}
export class QuadArrowPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const cx: number = width / 2;
        const cy: number = height / 2;
        const base: number = Math.min(width, height);
        const armW: number = base * 0.10;
        const armH: number = base * 0.10;
        const headW: number = base * 0.22;
        const headH: number = base * 0.22;
        return `
            M ${cx} 0

            L ${cx + headW} ${headH}
            L ${cx + armW} ${headH}
            L ${cx + armW} ${cy - armH}

            L ${width - headW} ${cy - armH}
            L ${width - headW} ${cy - headH}
            L ${width} ${cy}

            L ${width - headW} ${cy + headH}
            L ${width - headW} ${cy + armH}
            L ${cx + armW} ${cy + armH}

            L ${cx + armW} ${height - headH}
            L ${cx + headW} ${height - headH}
            L ${cx} ${height}

            L ${cx - headW} ${height - headH}
            L ${cx - armW} ${height - headH}
            L ${cx - armW} ${cy + armH}

            L ${headW} ${cy + armH}
            L ${headW} ${cy + headH}
            L 0 ${cy}

            L ${headW} ${cy - headH}
            L ${headW} ${cy - armH}
            L ${cx - armW} ${cy - armH}

            L ${cx - armW} ${headH}
            L ${cx - headW} ${headH}

            Z
        `;
    }
}
export class NotchedRightArrowPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const base: number = Math.min(width, height);
        const shaft: number = base * 0.30;
        const head: number = base * 0.50;
        const center: number = height / 2;
        const notch: number = width * 0.12;
        return `
            M ${notch} ${center}
            L 0 ${center - shaft}
            L ${width - head} ${center - shaft}
            L ${width - head} 0
            L ${width} ${center}
            L ${width - head} ${height}
            L ${width - head} ${center + shaft}
            L 0 ${center + shaft}
            Z
        `;
    }
}
export class StripedRightArrowPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const base: number = Math.min(width, height);
        const shaft: number = base * 0.30;
        const head: number = base * 0.50;
        const center: number = height / 2;
        const stripeWidth: number = width * 0.03;
        const stripeGap: number = width * 0.02;
        const bodyGap: number = width * 0.02; // extra gap
        const bodyStart: number =
            stripeWidth +
            stripeGap +
            stripeWidth +
            bodyGap;
        return `
            M ${bodyStart} ${center - shaft}
            L ${width - head} ${center - shaft}
            L ${width - head} 0
            L ${width} ${center}
            L ${width - head} ${height}
            L ${width - head} ${center + shaft}
            L ${bodyStart} ${center + shaft}
            Z

            M 0 ${center - shaft}
            L ${stripeWidth / 2} ${center - shaft}
            L ${stripeWidth / 2} ${center + shaft}
            L 0 ${center + shaft}
            Z

            M ${stripeWidth + stripeGap / 2} ${center - shaft}
            L ${stripeWidth + stripeGap + stripeWidth} ${center - shaft}
            L ${stripeWidth + stripeGap + stripeWidth} ${center + shaft}
            L ${stripeWidth + stripeGap / 2} ${center + shaft}
            Z
        `;
    }
}
export class HomePlatePathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const head: number = Math.min(width, height) * 0.35;
        return `
            M 0 0
            L ${width - head} 0
            L ${width} ${height / 2}
            L ${width - head} ${height}
            L 0 ${height}
            Z
        `;
    }
}
export class ChevronPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const inset: number = Math.min(width, height) * 0.35;
        const center: number = height / 2;
        return `
            M 0 0
            L ${width - inset} 0
            L ${width} ${center}
            L ${width - inset} ${height}
            L 0 ${height}
            L ${inset} ${center}
            Z
        `;
    }
}
export class RightArrowCalloutPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const base: number = Math.min(width, height);
        const head: number = base * 0.30;
        const shaft: number = base * 0.18;
        const center: number = height / 2;
        const boxWidth: number = width - head - (width * 0.12);
        return `
            M 0 0
            L ${boxWidth} 0
            L ${boxWidth} ${center - shaft}
            L ${width - head} ${center - shaft}
            L ${width - head} ${center - head}
            L ${width} ${center}
            L ${width - head} ${center + head}
            L ${width - head} ${center + shaft}
            L ${boxWidth} ${center + shaft}
            L ${boxWidth} ${height}
            L 0 ${height}

            Z
        `;
    }
}
export class LeftArrowCalloutPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const base: number = Math.min(width, height);
        const head: number = base * 0.30;
        const shaft: number = base * 0.18;
        const center: number = height / 2;
        const bodyStart: number = head + (width * 0.12);
        return `
            M ${bodyStart} 0
            L ${width} 0
            L ${width} ${height}
            L ${bodyStart} ${height}
            L ${bodyStart} ${center + shaft}
            L ${head} ${center + shaft}
            L ${head} ${center + head}
            L 0 ${center}
            L ${head} ${center - head}
            L ${head} ${center - shaft}
            L ${bodyStart} ${center - shaft}
            Z
        `;
    }
}
export class UpArrowCalloutPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const base: number = Math.min(width, height);
        const head: number = base * 0.30;
        const shaft: number = base * 0.18;
        const center: number = width / 2;
        const bodyStart: number = head + (height * 0.12);
        return `
            M ${center} 0
            L ${center + head} ${head}
            L ${center + shaft} ${head}
            L ${center + shaft} ${bodyStart}
            L ${width} ${bodyStart}
            L ${width} ${height}
            L 0 ${height}
            L 0 ${bodyStart}
            L ${center - shaft} ${bodyStart}
            L ${center - shaft} ${head}
            L ${center - head} ${head}
            Z
        `;
    }
}
export class DownArrowCalloutPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const base: number = Math.min(width, height);
        const head: number = base * 0.30;
        const shaft: number = base * 0.18;
        const center: number = width / 2;
        const bodyEnd: number = height - head - (height * 0.12);
        return `
            M 0 0
            L ${width} 0
            L ${width} ${bodyEnd}
            L ${center + shaft} ${bodyEnd}
            L ${center + shaft} ${height - head}
            L ${center + head} ${height - head}
            L ${center} ${height}
            L ${center - head} ${height - head}
            L ${center - shaft} ${height - head}
            L ${center - shaft} ${bodyEnd}
            L 0 ${bodyEnd}
            Z
        `;
    }
}
export class PlusPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const marginX: number = width * 0.18;
        const marginY: number = height * 0.18;
        const armWidth: number = (width - (marginX * 2)) * 0.12;
        const armHeight: number = (height - (marginY * 2)) * 0.12;
        const cx: number = width / 2;
        const cy: number = height / 2;
        return `
            M ${cx - armWidth} ${marginY}

            L ${cx + armWidth} ${marginY}
            L ${cx + armWidth} ${cy - armHeight}

            L ${width - marginX} ${cy - armHeight}
            L ${width - marginX} ${cy + armHeight}

            L ${cx + armWidth} ${cy + armHeight}
            L ${cx + armWidth} ${height - marginY}

            L ${cx - armWidth} ${height - marginY}
            L ${cx - armWidth} ${cy + armHeight}

            L ${marginX} ${cy + armHeight}
            L ${marginX} ${cy - armHeight}

            L ${cx - armWidth} ${cy - armHeight}

            Z
        `;
    }
}
export class MinusPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const marginX: number = width * 0.12;
        const barHeight: number = height * 0.20;
        const y: number = (height - barHeight) / 2;
        return `
            M ${marginX} ${y}

            L ${width - marginX} ${y}
            L ${width - marginX} ${y + barHeight}
            L ${marginX} ${y + barHeight}

            Z
        `;
    }
}
export class MultiplyPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const margin: number = Math.min(width, height) * 0.18;
        const band: number = Math.min(width, height) * 0.18;
        return `
            M ${margin} 0

            L ${width / 2} ${height / 2 - band}
            L ${width - margin} 0
            L ${width} ${margin}
            L ${width / 2 + band} ${height / 2}
            L ${width} ${height - margin}
            L ${width - margin} ${height}
            L ${width / 2} ${height / 2 + band}
            L ${margin} ${height}
            L 0 ${height - margin}
            L ${width / 2 - band} ${height / 2}
            L 0 ${margin}

            Z
        `;
    }
}
export class DivisionPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const barHeight: number = height * 0.18;
        const barWidth: number = width * 0.80;
        const barX: number = (width - barWidth) / 2;
        const barY: number = (height - barHeight) / 2;
        const radius: number = Math.min(width, height) * 0.12;
        const topDotY: number = height * 0.22;
        const bottomDotY: number = height * 0.78;
        const centerX: number = width / 2;
        return `
            M ${barX} ${barY}
            L ${barX + barWidth} ${barY}
            L ${barX + barWidth} ${barY + barHeight}
            L ${barX} ${barY + barHeight}
            Z

            M ${centerX} ${topDotY}
            m -${radius}, 0
            a ${radius},${radius} 0 1,0 ${radius * 2},0
            a ${radius},${radius} 0 1,0 -${radius * 2},0

            M ${centerX} ${bottomDotY}
            m -${radius}, 0
            a ${radius},${radius} 0 1,0 ${radius * 2},0
            a ${radius},${radius} 0 1,0 -${radius * 2},0
        `;
    }
}
export class EqualPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const barHeight: number = height * 0.16;
        const barWidth: number = width * 0.80;
        const x: number = (width - barWidth) / 2;
        const topY: number = height * 0.28;
        const bottomY: number = height * 0.56;
        return `
            M ${x} ${topY}
            L ${x + barWidth} ${topY}
            L ${x + barWidth} ${topY + barHeight}
            L ${x} ${topY + barHeight}
            Z

            M ${x} ${bottomY}
            L ${x + barWidth} ${bottomY}
            L ${x + barWidth} ${bottomY + barHeight}
            L ${x} ${bottomY + barHeight}
            Z
        `;
    }
}
export class StarPathGenerator implements ShapePathGenerator {
    private points: number;
    constructor(points: number) {
        this.points = points;
    }
    public getPath(width: number, height: number): string {
        const cx: number = width / 2;
        const cy: number = height / 2;
        const outerRadiusX: number = width / 2;
        const outerRadiusY: number = height / 2;
        const innerRadiusX: number = outerRadiusX * 0.45;
        const innerRadiusY: number = outerRadiusY * 0.45;
        const step: number = Math.PI / this.points;
        let path: string = '';
        for (let i: number = 0; i < this.points * 2; i++) {
            const outer: boolean = i % 2 === 0;
            const angle: number =
                i * step - Math.PI / 2;
            const x: number =
                cx + Math.cos(angle) *
                (outer ? outerRadiusX : innerRadiusX);
            const y: number =
                cy + Math.sin(angle) *
                (outer ? outerRadiusY : innerRadiusY);
            path +=
                i === 0
                    ? `M ${x} ${y}`
                    : ` L ${x} ${y}`;
        }
        return path + ' Z';
    }
}
export class Star4PathGenerator extends StarPathGenerator {
    constructor() { super(4); }
}
export class Star5PathGenerator extends StarPathGenerator {
    constructor() { super(5); }
}
export class Star6PathGenerator extends StarPathGenerator {
    constructor() { super(6); }
}
export class Star7PathGenerator extends StarPathGenerator {
    constructor() { super(7); }
}
export class Star8PathGenerator extends StarPathGenerator {
    constructor() { super(8); }
}
export class Star10PathGenerator extends StarPathGenerator {
    constructor() { super(10); }
}
export class Star12PathGenerator extends StarPathGenerator {
    constructor() { super(12); }
}
export class Star16PathGenerator extends StarPathGenerator {
    constructor() { super(16); }
}
export class Star24PathGenerator extends StarPathGenerator {
    constructor() { super(24); }
}
export class Star32PathGenerator extends StarPathGenerator {
    constructor() { super(32); }
}

export class RectangularCalloutPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const bodyBottom: number = height * 0.88;
        const tipX: number = width * 0.33;
        const tipY: number = height;
        const neckHalf: number = Math.min(width, height) * 0.10;
        const neckLeft: number = tipX - neckHalf;
        const neckRight: number = tipX + neckHalf;
        return `M 0 0
                L ${width} 0
                L ${width} ${bodyBottom}
                L ${neckRight} ${bodyBottom}
                L ${tipX} ${tipY}
                L ${neckLeft} ${bodyBottom}
                L 0 ${bodyBottom}
                Z`;
    }
}

export class RoundedRectangularCalloutPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const bodyBottom: number = height * 0.88;
        const tipX: number = width * 0.33;
        const tipY: number = height;
        const neckHalf: number = Math.min(width, height) * 0.10;
        const radius: number = Math.min(width, bodyBottom) * 0.16;
        const neckLeft: number = Math.max(tipX - neckHalf, radius);
        const neckRight: number = neckLeft + neckHalf * 2;
        return `M ${radius} 0
                H ${width - radius}
                A ${radius} ${radius} 0 0 1 ${width} ${radius}
                V ${bodyBottom - radius}
                A ${radius} ${radius} 0 0 1 ${width - radius} ${bodyBottom}
                H ${neckRight}
                L ${tipX} ${tipY}
                L ${neckLeft} ${bodyBottom}
                H ${radius}
                A ${radius} ${radius} 0 0 1 0 ${bodyBottom - radius}
                V ${radius}
                A ${radius} ${radius} 0 0 1 ${radius} 0
                Z`;
    }
}

export class FlowchartProcessPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        return `
            M 0 0
            L ${width} 0
            L ${width} ${height}
            L 0 ${height}
            Z
        `;
    }
}

export class FlowchartDecisionPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        return `
            M ${width / 2} 0
            L ${width} ${height / 2}
            L ${width / 2} ${height}
            L 0 ${height / 2}
            Z
        `;
    }
}

export class FlowchartDataPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const skew: number = width * 0.2;
        return `
            M ${skew} 0
            L ${width} 0
            L ${width - skew} ${height}
            L 0 ${height}
            Z
        `;
    }
}

export class FlowchartTerminatorPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const radius: number = height / 2;
        return `
            M ${radius} 0
            H ${width - radius}
            A ${radius} ${radius} 0 0 1 ${width - radius} ${height}
            H ${radius}
            A ${radius} ${radius} 0 0 1 ${radius} 0
            Z
        `;
    }
}

export class FlowchartConnectorPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const rx: number = width / 2;
        const ry: number = height / 2;
        return `
            M ${rx} 0
            A ${rx} ${ry} 0 1 1 ${rx} ${height}
            A ${rx} ${ry} 0 1 1 ${rx} 0
            Z
        `;
    }
}

export class FlowchartOffPageConnectorPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const neck: number = height * 0.3;
        return `
            M 0 0
            L ${width} 0
            L ${width} ${height - neck}
            L ${width / 2} ${height}
            L 0 ${height - neck}
            Z
        `;
    }
}

export class FlowchartDelayPathGenerator implements ShapePathGenerator {
    public getPath(width: number, height: number): string {
        const radius: number = height / 2;
        return `
            M 0 0
            H ${width - radius}
            A ${radius} ${radius}
              0 0 1
              ${width - radius}
              ${height}
            H 0
            Z
        `;
    }
}
