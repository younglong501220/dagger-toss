export type GameState = 'START' | 'PLAYING' | 'GAMEOVER' | 'STAGE_CLEAR';

export interface TargetLog {
  x: number;
  y: number;
  radius: number;
  angle: number;
  speed: number;
  baseSpeed: number;
  dirTimer: number;
  targetVariation?: 'normal' | 'fast' | 'reverse' | 'boss';
}

export interface FlyingKnife {
  x: number;
  y: number;
  vy: number;
}

export interface FailingKnife {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  decay: number;
  size: number;
  color: string;
}

export interface WoodPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  size: number;
  color?: string;
}
