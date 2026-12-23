import type { ParkZone } from '../city/ParksAndProps';
import type { BuildingInfo } from '../types';

/**
 * High-DPI 2D canvas mini-map showing Sunbay Harbour's waterfront, parks,
 * glass towers, Helios Twin Spire, active mission target, and KESTREL's heading.
 */
export class MiniMap {
  public readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly size = 148;
  private readonly dpr = Math.min(window.devicePixelRatio || 1, 2);

  private readonly minX = -195;
  private readonly maxX = 115;
  private readonly minZ = -205;
  private readonly maxZ = 205;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'ks-minimap-canvas';
    this.canvas.width = this.size * this.dpr;
    this.canvas.height = this.size * this.dpr;
    this.canvas.style.width = `${this.size}px`;
    this.canvas.style.height = `${this.size}px`;
    this.ctx = this.canvas.getContext('2d')!;
    this.ctx.scale(this.dpr, this.dpr);
  }

  private toMapX(x: number): number {
    return ((x - this.minX) / (this.maxX - this.minX)) * this.size;
  }

  private toMapY(z: number): number {
    return ((z - this.minZ) / (this.maxZ - this.minZ)) * this.size;
  }

  render(
    buildings: BuildingInfo[],
    parks: ParkZone[],
    heroX: number,
    heroZ: number,
    heroYaw: number,
    inRangeIds: Set<string>,
    activeTarget: BuildingInfo | null,
    grappleTarget: BuildingInfo | null,
    elapsed: number,
  ): void {
    const ctx = this.ctx;
    const s = this.size;

    // Landmass background
    ctx.fillStyle = '#dde5e8';
    ctx.fillRect(0, 0, s, s);

    // Sunlit teal bay east of seawall (x = 68)
    const shoreX = this.toMapX(68);
    ctx.fillStyle = '#5bb3c2';
    ctx.fillRect(shoreX, 0, s - shoreX, s);
    ctx.fillStyle = '#131b2b';
    ctx.fillRect(shoreX - 1, 0, 2, s);

    // Emerald parks
    ctx.fillStyle = '#54a259';
    for (const p of parks) {
      const px = this.toMapX(p.x - p.w / 2);
      const py = this.toMapY(p.z - p.d / 2);
      const pw = this.toMapX(p.x + p.w / 2) - px;
      const ph = this.toMapY(p.z + p.d / 2) - py;
      ctx.fillRect(px, py, pw, ph);
    }

    // Tower footprints
    for (const b of buildings) {
      const bx = this.toMapX(b.centerX - b.width / 2);
      const by = this.toMapY(b.centerZ - b.depth / 2);
      const bw = Math.max(3, this.toMapX(b.centerX + b.width / 2) - bx);
      const bh = Math.max(3, this.toMapY(b.centerZ + b.depth / 2) - by);

      if (b.isLandmark) {
        ctx.fillStyle = '#f2a900';
      } else if (inRangeIds.has(b.id)) {
        ctx.fillStyle = '#20d1be';
      } else {
        ctx.fillStyle = '#6c8599';
      }
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeStyle = '#131b2b';
      ctx.lineWidth = 0.7;
      ctx.strokeRect(bx, by, bw, bh);
    }

    // Active mission pulsing beacon ring
    if (activeTarget) {
      const tx = this.toMapX(activeTarget.centerX);
      const ty = this.toMapY(activeTarget.centerZ);
      const pulse = 5 + Math.sin(elapsed * 6) * 2.5;
      ctx.strokeStyle = '#e85d2a';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(tx, ty, pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#f2a900';
      ctx.beginPath();
      ctx.arc(tx, ty, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#131b2b';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Grapple line preview while swinging
    const hx = this.toMapX(heroX);
    const hy = this.toMapY(heroZ);
    if (grappleTarget) {
      ctx.strokeStyle = '#f2a900';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(this.toMapX(grappleTarget.centerX), this.toMapY(grappleTarget.centerZ));
      ctx.stroke();
    }

    // Hero directional arrow chevron
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(-heroYaw + Math.PI);
    ctx.fillStyle = '#e85d2a';
    ctx.strokeStyle = '#131b2b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.8, 4.5);
    ctx.lineTo(0, 2.2);
    ctx.lineTo(-4.8, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
