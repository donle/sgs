import { PlayerId } from 'core/player/player_props';

export type Point = {
  x: number;
  y: number;
};

export class AnimationPosition {
  private positions:
    | {
        playerId: PlayerId;
        position?: Point;
      }[]
    | undefined;

  private registeredPositions = new Map<PlayerId, Point>();
  private domCachedPositions = new Map<PlayerId, Point>();
  private cacheInvalidationFrame: number | undefined;

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', () => {
        this.invalidateCache();
      });
    }
  }

  public invalidateCache() {
    this.domCachedPositions.clear();
    if (this.positions) {
      for (const item of this.positions) {
        if (!this.registeredPositions.has(item.playerId)) {
          item.position = undefined;
        }
      }
    }
  }

  /**
   * DOM coordinates are only cached for the current animation frame so that
   * layout changes other than window resize cannot leave stale coordinates.
   */
  private scheduleInvalidateCache() {
    if (this.cacheInvalidationFrame !== undefined) {
      return;
    }
    if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
      return;
    }

    this.cacheInvalidationFrame = window.requestAnimationFrame(() => {
      this.cacheInvalidationFrame = undefined;
      this.invalidateCache();
    });
  }

  public registerPosition(playerId: PlayerId, position: Point) {
    this.registeredPositions.set(playerId, { x: position.x, y: position.y });
    this.positions = this.positions || [];
    const existing = this.positions.find(p => p.playerId === playerId);
    if (existing) {
      existing.position = { x: position.x, y: position.y };
    } else {
      this.positions.push({ playerId, position: { x: position.x, y: position.y } });
    }
  }

  public unregisterPosition(playerId: PlayerId) {
    this.registeredPositions.delete(playerId);
    this.domCachedPositions.delete(playerId);
    const existingPosition = this.positions?.find(pos => pos.playerId === playerId);
    if (existingPosition) {
      existingPosition.position = undefined;
    }
  }

  public clearRegisteredPositions() {
    this.registeredPositions.clear();
    this.invalidateCache();
  }

  insertPlayer(playerId: PlayerId) {
    this.positions = this.positions || [];
    if (this.positions.find(position => position.playerId === playerId)) {
      return;
    }

    this.positions.push({ playerId });
  }

  private getFallbackCenter(): Point {
    if (typeof window === 'undefined') {
      return { x: 640, y: 360 };
    }
    return {
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
    };
  }

  private calculateDomPosition(playerId: PlayerId, isCurrentPlayer?: boolean): Point | undefined {
    if (typeof document === 'undefined') {
      return undefined;
    }
    const playerCardElement = document.getElementById(playerId);
    if (!playerCardElement) {
      return undefined;
    }

    const rect = playerCardElement.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      return undefined;
    }

    const left = rect.left + window.scrollX;
    const top = rect.top + window.scrollY;
    const position: Point = isCurrentPlayer
      ? {
          x: left + playerCardElement.clientWidth / 2,
          y: top + 12,
        }
      : {
          x: left + playerCardElement.clientWidth / 2,
          y: top + playerCardElement.clientHeight / 2,
        };

    this.domCachedPositions.set(playerId, position);
    this.scheduleInvalidateCache();
    this.positions = this.positions || [];
    const existingPosition = this.positions.find(pos => pos.playerId === playerId);
    if (existingPosition) {
      existingPosition.position = position;
    } else {
      this.positions.push({
        playerId,
        position,
      });
    }
    return position;
  }

  public getPosition(playerId: PlayerId, isCurrentPlayer?: boolean): Point {
    const registered = this.registeredPositions.get(playerId);
    if (registered) {
      return registered;
    }

    const cached = this.domCachedPositions.get(playerId);
    if (cached) {
      return cached;
    }

    const computed = this.calculateDomPosition(playerId, isCurrentPlayer);
    if (computed) {
      return computed;
    }

    const existing = this.positions?.find(position => position.playerId === playerId)?.position;
    if (existing) {
      return existing;
    }

    return this.getFallbackCenter();
  }
}
