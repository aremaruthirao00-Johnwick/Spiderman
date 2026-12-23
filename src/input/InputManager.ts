import * as THREE from 'three';

export interface InputCallbacks {
  onBuildingClick: (buildingId: string) => void;
  onOrbit: (deltaX: number, deltaY: number) => void;
  onZoom: (delta: number) => void;
  onTogglePause: () => void;
  onResetHero: () => void;
  onBoost: () => void;
}

/**
 * Unified mouse + touch input manager.
 * Distinguishes crisp click/tap-to-swing from camera orbit dragging and pinch zoom.
 */
export class InputManager {
  public hoveredBuildingId: string | null = null;

  private readonly dom: HTMLElement;
  private readonly camera: THREE.Camera;
  private readonly raycastTargets: THREE.Object3D[];
  private readonly callbacks: InputCallbacks;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNDC = new THREE.Vector2();

  private activePointers = new Map<number, { x: number; y: number }>();
  private dragStartX = 0;
  private dragStartY = 0;
  private lastX = 0;
  private lastY = 0;
  private isDragging = false;
  private dragMoved = 0;
  private lastPinchDist: number | null = null;
  private enabled = true;

  constructor(
    dom: HTMLElement,
    camera: THREE.Camera,
    raycastTargets: THREE.Object3D[],
    callbacks: InputCallbacks,
  ) {
    this.dom = dom;
    this.camera = camera;
    this.raycastTargets = raycastTargets;
    this.callbacks = callbacks;

    this.dom.style.touchAction = 'none';
    this.dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    this.dom.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('keydown', this.onKeyDown);
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.hoveredBuildingId = null;
      this.isDragging = false;
      this.activePointers.clear();
      this.lastPinchDist = null;
      this.dom.style.cursor = 'default';
    }
  }

  private raycastBuilding(clientX: number, clientY: number): string | null {
    const rect = this.dom.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.raycastTargets, false);
    for (const hit of hits) {
      const id = hit.object.userData?.buildingId as string | undefined;
      if (id) return id;
    }
    return null;
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (!this.enabled) return;
    if (e.button !== 0 && e.pointerType === 'mouse' && e.button !== 2) return;

    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.activePointers.size === 1) {
      this.isDragging = true;
      this.dragMoved = 0;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
    } else if (this.activePointers.size === 2) {
      const pts = [...this.activePointers.values()];
      this.lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.enabled) return;

    if (this.activePointers.has(e.pointerId)) {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (this.activePointers.size === 2) {
      const pts = [...this.activePointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (this.lastPinchDist !== null) {
        this.callbacks.onZoom((this.lastPinchDist - dist) * 2.2);
      }
      this.lastPinchDist = dist;
      this.dragMoved = 999;
      return;
    }

    if (this.isDragging) {
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.dragMoved = Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY);
      if (this.dragMoved >= 6) {
        this.callbacks.onOrbit(dx, dy);
        this.dom.style.cursor = 'grabbing';
      }
      return;
    }

    // Desktop hover detection
    if (e.pointerType === 'mouse') {
      const rect = this.dom.getBoundingClientRect();
      const inside =
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;
      if (inside) {
        this.hoveredBuildingId = this.raycastBuilding(e.clientX, e.clientY);
        this.dom.style.cursor = this.hoveredBuildingId ? 'pointer' : 'grab';
      } else {
        this.hoveredBuildingId = null;
      }
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    const wasTracked = this.activePointers.has(e.pointerId);
    this.activePointers.delete(e.pointerId);
    if (this.activePointers.size < 2) {
      this.lastPinchDist = null;
    }

    if (!this.enabled || !wasTracked) return;

    if (this.isDragging && this.activePointers.size === 0) {
      const wasClick = this.dragMoved < 10;
      this.isDragging = false;
      if (wasClick) {
        const hitId = this.raycastBuilding(e.clientX, e.clientY);
        if (hitId) {
          this.callbacks.onBuildingClick(hitId);
        }
      }
      this.dom.style.cursor = this.hoveredBuildingId ? 'pointer' : 'grab';
    }
  };

  private onWheel = (e: WheelEvent): void => {
    if (!this.enabled) return;
    e.preventDefault();
    this.callbacks.onZoom(e.deltaY);
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'Escape' || e.code === 'KeyP') {
      this.callbacks.onTogglePause();
    } else if (e.code === 'KeyR' && this.enabled) {
      this.callbacks.onResetHero();
    } else if (e.code === 'Space' && this.enabled) {
      e.preventDefault();
      this.callbacks.onBoost();
    }
  };

  dispose(): void {
    this.dom.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    this.dom.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('keydown', this.onKeyDown);
  }
}
