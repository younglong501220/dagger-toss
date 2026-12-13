import { gamePause } from '../pauseControl';
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Volume2, VolumeX, RotateCcw, Trophy, Award } from 'lucide-react';
import { soundManager } from '../audio';
import { GameState, TargetLog, FlyingKnife, FailingKnife, Particle, WoodPiece } from '../types';

const CW = 420;
const CH = 720;
const KNIFE_WIDTH = 18;
const KNIFE_HEIGHT = 70;
const TARGET_RADIUS = 68;
const MIN_ANGLE_DIFF = 0.23; // Collision angle threshold in radians

export const KnifeHitGame: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // React state for UI overlays and indicators
  const [gameState, setGameState] = useState<GameState>('START');
  const [score, setScore] = useState<number>(0);
  const [highScore, setHighScore] = useState<number>(() => {
    const saved = localStorage.getItem('knife_hit_highscore');
    return saved ? parseInt(saved, 10) : 0;
  });
  const [stage, setStage] = useState<number>(1);
  const [knivesLeftUI, setKnivesLeftUI] = useState<number>(7);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [stageBanner, setStageBanner] = useState<string | null>(null);

  // Mutable game refs for 60fps canvas loop
  const stateRef = useRef<GameState>('START');
  const scoreRef = useRef<number>(0);
  const stageRef = useRef<number>(1);
  const shakeTimerRef = useRef<number>(0);

  const targetRef = useRef<TargetLog>({
    x: CW / 2,
    y: 200,
    radius: TARGET_RADIUS,
    angle: 0,
    speed: 0.03,
    baseSpeed: 0.03,
    dirTimer: 0,
  });

  const knivesOnTargetRef = useRef<number[]>([]);
  const flyingKnifeRef = useRef<FlyingKnife | null>(null);
  const failingKnifeRef = useRef<FailingKnife | null>(null);
  const nextKnifeReadyRef = useRef<boolean>(true);
  const knivesLeftRef = useRef<number>(7);
  const particlesRef = useRef<Particle[]>([]);
  const brokenWoodPiecesRef = useRef<WoodPiece[]>([]);

  // Update highscore
  const checkHighScore = useCallback((currentScore: number) => {
    setHighScore((prev) => {
      if (currentScore > prev) {
        localStorage.setItem('knife_hit_highscore', currentScore.toString());
        return currentScore;
      }
      return prev;
    });
  }, []);

  // Stage initialization
  const initStage = useCallback((s: number) => {
    stageRef.current = s;
    setStage(s);
    knivesOnTargetRef.current = [];
    const count = 6 + Math.min(s, 6);
    knivesLeftRef.current = count;
    setKnivesLeftUI(count);

    // Target rotational speed and behavior
    const target = targetRef.current;
    target.angle = 0;
    target.baseSpeed = 0.025 + Math.min(s * 0.005, 0.045);
    target.speed = target.baseSpeed;
    target.dirTimer = 0;

    // Stage 2 and above: random initial obstacle knives
    if (s > 1) {
      const initialKnives = Math.min(Math.floor(s / 2), 3);
      for (let i = 0; i < initialKnives; i++) {
        knivesOnTargetRef.current.push(
          Math.PI * 2 * (i / initialKnives) + Math.random() * 0.3
        );
      }
    }

    flyingKnifeRef.current = null;
    failingKnifeRef.current = null;
    nextKnifeReadyRef.current = true;
  }, []);

  // Particle spawns
  const spawnSparks = (x: number, y: number, color = '#e0a050', count = 12) => {
    for (let i = 0; i < count; i++) {
      particlesRef.current.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 9,
        vy: (Math.random() - 0.5) * 9,
        life: 1,
        decay: 0.03 + Math.random() * 0.035,
        size: 2 + Math.random() * 3,
        color,
      });
    }
  };

  const breakWoodTarget = () => {
    const target = targetRef.current;
    const colors = ['#8B5A2B', '#5c3a1e', '#a06a38', '#6d4522', '#d29b67'];
    for (let i = 0; i < 12; i++) {
      brokenWoodPiecesRef.current.push({
        x: target.x + (Math.random() - 0.5) * 40,
        y: target.y + (Math.random() - 0.5) * 40,
        vx: (Math.random() - 0.5) * 14,
        vy: -5 - Math.random() * 9,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 0.25,
        size: 16 + Math.random() * 24,
        color: colors[i % colors.length],
      });
    }
  };

  // Throw action
  const throwKnife = useCallback(() => {
    if (stateRef.current !== 'PLAYING' || !nextKnifeReadyRef.current || flyingKnifeRef.current) {
      return;
    }

    soundManager.play('throw');
    flyingKnifeRef.current = {
      x: CW / 2,
      y: CH - 140,
      vy: -34, // Crisp throw velocity
    };
    nextKnifeReadyRef.current = false;
  }, []);

  // Main input handler
  const handleAction = useCallback(() => {
    soundManager.init();

    if (stateRef.current === 'START') {
      scoreRef.current = 0;
      setScore(0);
      initStage(1);
      stateRef.current = 'PLAYING';
      setGameState('PLAYING');
    } else if (stateRef.current === 'PLAYING') {
      throwKnife();
    } else if (stateRef.current === 'GAMEOVER') {
      scoreRef.current = 0;
      setScore(0);
      initStage(1);
      stateRef.current = 'PLAYING';
      setGameState('PLAYING');
    }
  }, [initStage, throwKnife]);

  // Restart game explicitly
  const restartGame = useCallback((e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    soundManager.play('click');
    scoreRef.current = 0;
    setScore(0);
    initStage(1);
    stateRef.current = 'PLAYING';
    setGameState('PLAYING');
  }, [initStage]);

  // Toggle sound
  const toggleSound = (e: React.MouseEvent) => {
    e.stopPropagation();
    const muted = soundManager.toggleMute();
    setIsMuted(muted);
  };

  // Drawing helpers
  const drawKnifeShape = (ctx: CanvasRenderingContext2D, x: number, y: number, inverted = false) => {
    ctx.save();
    ctx.translate(x, y);
    if (inverted) ctx.rotate(Math.PI);

    // Knife Blade (Dual Tone Steel for crisp depth)
    ctx.beginPath();
    ctx.moveTo(-KNIFE_WIDTH / 2, KNIFE_HEIGHT / 2 - 16);
    ctx.lineTo(0, -KNIFE_HEIGHT / 2);
    ctx.lineTo(KNIFE_WIDTH / 2, KNIFE_HEIGHT / 2 - 16);
    ctx.closePath();
    ctx.fillStyle = '#f0f3f6';
    ctx.fill();

    // Blade shadow/bevel on left edge
    ctx.beginPath();
    ctx.moveTo(0, -KNIFE_HEIGHT / 2);
    ctx.lineTo(KNIFE_WIDTH / 2, KNIFE_HEIGHT / 2 - 16);
    ctx.lineTo(0, KNIFE_HEIGHT / 2 - 16);
    ctx.closePath();
    ctx.fillStyle = '#d1d8e0';
    ctx.fill();

    // Center groove line
    ctx.beginPath();
    ctx.moveTo(0, -KNIFE_HEIGHT / 2 + 12);
    ctx.lineTo(0, KNIFE_HEIGHT / 2 - 20);
    ctx.strokeStyle = '#b4bcc6';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Gold Guard / Crossbar
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-KNIFE_WIDTH * 0.75, KNIFE_HEIGHT / 2 - 16, KNIFE_WIDTH * 1.5, 4.5);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-KNIFE_WIDTH * 0.75, KNIFE_HEIGHT / 2 - 12.5, KNIFE_WIDTH * 1.5, 1.2);

    // Handle / Grip
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(-KNIFE_WIDTH / 3, KNIFE_HEIGHT / 2 - 11.5, KNIFE_WIDTH * 0.66, 17, [2]);
    ctx.fill();

    // Handle wrapping ribs
    ctx.fillStyle = '#334155';
    ctx.fillRect(-KNIFE_WIDTH / 3 + 1, KNIFE_HEIGHT / 2 - 7, KNIFE_WIDTH * 0.66 - 2, 2);
    ctx.fillRect(-KNIFE_WIDTH / 3 + 1, KNIFE_HEIGHT / 2 - 2, KNIFE_WIDTH * 0.66 - 2, 2);
    ctx.fillRect(-KNIFE_WIDTH / 3 + 1, KNIFE_HEIGHT / 2 + 3, KNIFE_WIDTH * 0.66 - 2, 2);

    // Pommel (butt cap)
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.arc(0, KNIFE_HEIGHT / 2 + 6.5, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  const drawTarget = (ctx: CanvasRenderingContext2D) => {
    const target = targetRef.current;
    ctx.save();
    ctx.translate(target.x, target.y);
    ctx.rotate(target.angle);

    // Drop shadow under the log
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 10;
    ctx.beginPath();
    ctx.arc(0, 0, target.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#8B5A2B';
    ctx.fill();
    ctx.restore();

    // Outer bark rim
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#50321a';
    ctx.stroke();

    // Concentric growth rings
    ctx.beginPath();
    ctx.arc(0, 0, target.radius * 0.8, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(74, 43, 19, 0.4)';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, target.radius * 0.58, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(74, 43, 19, 0.35)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, target.radius * 0.36, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(74, 43, 19, 0.4)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Core center bullseye knot
    ctx.beginPath();
    ctx.arc(0, 0, target.radius * 0.16, 0, Math.PI * 2);
    ctx.fillStyle = '#5c381c';
    ctx.fill();

    // Subtle wood grain radial slices
    ctx.strokeStyle = 'rgba(60, 35, 15, 0.15)';
    ctx.lineWidth = 2;
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 3) {
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12);
      ctx.lineTo(Math.cos(a) * (target.radius - 8), Math.sin(a) * (target.radius - 8));
      ctx.stroke();
    }

    // Knives embedded in the log
    knivesOnTargetRef.current.forEach((knifeAngle) => {
      ctx.save();
      ctx.rotate(knifeAngle);
      drawKnifeShape(ctx, 0, target.radius + KNIFE_HEIGHT / 2 - 10, true);
      ctx.restore();
    });

    ctx.restore();
  };

  const drawUI = (ctx: CanvasRenderingContext2D) => {
    // Inventory knives indicator along bottom-left
    const leftCount = knivesLeftRef.current;
    const maxVisible = Math.min(leftCount, 12);

    for (let i = 0; i < maxVisible; i++) {
      ctx.save();
      ctx.translate(32, CH - 45 - i * 19);
      ctx.scale(0.38, 0.38);
      drawKnifeShape(ctx, 0, 0);
      ctx.restore();
    }

    // Knife count badge
    if (leftCount > 0) {
      ctx.save();
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.fillText(`×${leftCount}`, 46, CH - 36);
      ctx.restore();
    }

    // Waiting knife at the bottom launcher
    if (
      stateRef.current === 'PLAYING' &&
      nextKnifeReadyRef.current &&
      knivesLeftRef.current > 0
    ) {
      drawKnifeShape(ctx, CW / 2, CH - 140);
    }
  };

  // 暫停鈕（遊戲進行中才出現）、P／Esc、切換分頁自動暫停
  useEffect(
    () =>
      gamePause.mount({
        container: containerRef.current,
        top: 56,
        canPause: () => stateRef.current === 'PLAYING' || stateRef.current === 'STAGE_CLEAR',
      }),
    [],
  );

  // Keyboard handler
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        handleAction();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleAction]);

  // Main Canvas Game Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;

    const update = () => {
      // Screen shake countdown
      if (shakeTimerRef.current > 0) {
        shakeTimerRef.current--;
      }

      // 1. Target log rotation physics & speed reversals
      const target = targetRef.current;
      const currentStage = stageRef.current;
      if (stateRef.current === 'PLAYING' || stateRef.current === 'STAGE_CLEAR') {
        target.angle += target.speed;

        if (currentStage >= 2) {
          target.dirTimer++;

          // Dynamic speed variations based on stage
          const switchThreshold = Math.max(90, 160 - currentStage * 8);
          if (target.dirTimer > switchThreshold) {
            target.speed = -target.speed;
            target.dirTimer = 0;
          }
        }
      }

      // 2. Flying Knife physics and collision detection
      const flyingKnife = flyingKnifeRef.current;
      if (flyingKnife) {
        flyingKnife.y += flyingKnife.vy;

        const hitDistance = target.radius + KNIFE_HEIGHT / 2 - 10;
        if (flyingKnife.y <= target.y + hitDistance) {
          const hitY = target.y + hitDistance;
          flyingKnife.y = hitY;

          // Relative angle on target (bottom is PI / 2)
          let relativeAngle = (Math.PI / 2 - target.angle) % (Math.PI * 2);
          if (relativeAngle < 0) relativeAngle += Math.PI * 2;

          // Collision test with existing knives
          let collided = false;
          for (const angle of knivesOnTargetRef.current) {
            let diff = Math.abs(angle - relativeAngle);
            if (diff > Math.PI) diff = Math.PI * 2 - diff;

            if (diff < MIN_ANGLE_DIFF) {
              collided = true;
              break;
            }
          }

          if (collided) {
            // Metallic clash -> Game Over
            soundManager.play('clash');
            shakeTimerRef.current = 16;
            spawnSparks(CW / 2, hitY, '#ffffff', 22);
            spawnSparks(CW / 2, hitY, '#fbbf24', 12);

            failingKnifeRef.current = {
              x: CW / 2,
              y: hitY,
              vx: 5 + (Math.random() - 0.5) * 4,
              vy: 3,
              rot: 0,
              vrot: 0.22,
            };
            flyingKnifeRef.current = null;
            stateRef.current = 'GAMEOVER';
            setGameState('GAMEOVER');
            checkHighScore(scoreRef.current);
          } else {
            // Successful log penetration
            soundManager.play('hit');
            shakeTimerRef.current = 6;
            spawnSparks(CW / 2, hitY, '#c88a4b', 12);
            spawnSparks(CW / 2, hitY, '#fcd34d', 4);

            knivesOnTargetRef.current.push(relativeAngle);
            flyingKnifeRef.current = null;
            scoreRef.current++;
            setScore(scoreRef.current);
            checkHighScore(scoreRef.current);

            knivesLeftRef.current--;
            setKnivesLeftUI(knivesLeftRef.current);

            // Check stage clear
            if (knivesLeftRef.current <= 0) {
              soundManager.play('break');
              stateRef.current = 'STAGE_CLEAR';
              setGameState('STAGE_CLEAR');
              setStageBanner(`STAGE ${currentStage} CLEAR!`);
              breakWoodTarget();

              setTimeout(() => {
                setStageBanner(null);
                initStage(currentStage + 1);
                stateRef.current = 'PLAYING';
                setGameState('PLAYING');
              }, 1100);
            } else {
              // Prepare next knife
              setTimeout(() => {
                if (stateRef.current === 'PLAYING') {
                  nextKnifeReadyRef.current = true;
                }
              }, 120);
            }
          }
        }
      }

      // 3. Failing Knife dynamics (bounce and fall with gravity)
      const failingKnife = failingKnifeRef.current;
      if (failingKnife) {
        failingKnife.x += failingKnife.vx;
        failingKnife.y += failingKnife.vy;
        failingKnife.vy += 0.85; // Gravity
        failingKnife.rot += failingKnife.vrot;
      }

      // 4. Shattered Wood Pieces (stage clear explosion)
      const woodPieces = brokenWoodPiecesRef.current;
      for (let i = woodPieces.length - 1; i >= 0; i--) {
        const p = woodPieces[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.55;
        p.rot += p.vrot;
        if (p.y > CH + 60) {
          woodPieces.splice(i, 1);
        }
      }

      // 5. Spark Particles update
      const particles = particlesRef.current;
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life -= p.decay;
        if (p.life <= 0) {
          particles.splice(i, 1);
        }
      }
    };

    const render = () => {
      ctx.clearRect(0, 0, CW, CH);

      ctx.save();
      // Screen shake translation
      if (shakeTimerRef.current > 0) {
        ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
      }

      // 1. Draw Target (hidden during wood shatter)
      if (stateRef.current !== 'STAGE_CLEAR') {
        drawTarget(ctx);
      }

      // 2. Draw Flying Knife
      const flyingKnife = flyingKnifeRef.current;
      if (flyingKnife) {
        drawKnifeShape(ctx, flyingKnife.x, flyingKnife.y);
      }

      // 3. Draw Failing Knife
      const failingKnife = failingKnifeRef.current;
      if (failingKnife) {
        ctx.save();
        ctx.translate(failingKnife.x, failingKnife.y);
        ctx.rotate(failingKnife.rot);
        drawKnifeShape(ctx, 0, 0);
        ctx.restore();
      }

      // 4. Draw Broken Wood Pieces
      brokenWoodPiecesRef.current.forEach((p) => {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color || '#8B5A2B';
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        ctx.strokeStyle = '#3e2411';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-p.size / 2, -p.size / 2, p.size, p.size);
        ctx.restore();
      });

      // 5. Draw Sparks
      particlesRef.current.forEach((p) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.5, p.size * p.life), 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fill();
        ctx.globalAlpha = 1.0;
      });

      // 6. Draw HUD & Bottom Inventory
      drawUI(ctx);

      ctx.restore();
    };

    const loop = () => {
      // 暫停中只畫面、不更新
      if (!gamePause.isPaused()) update();
      render();
      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [checkHighScore, initStage]);

  return (
    <div
      id="game-viewport-container"
      className="relative w-full h-screen flex items-center justify-center bg-[#0d0e15] overflow-hidden p-2 sm:p-4 font-sans select-none"
    >
      {/* Background Decorative Ambient Lighting */}
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden">
        <div className="w-[500px] h-[500px] bg-amber-600/10 rounded-full blur-[100px] transform -translate-y-20" />
        <div className="w-[400px] h-[400px] bg-indigo-600/10 rounded-full blur-[90px] transform translate-y-36" />
      </div>

      {/* Main Arcade Frame Container */}
      <div
        id="game-container"
        ref={containerRef}
        className="relative w-full max-w-[420px] h-full max-h-[720px] rounded-2xl overflow-hidden shadow-2xl ring-1 ring-white/10 bg-gradient-to-b from-[#212130] via-[#161623] to-[#0f0f17] flex flex-col justify-between"
        style={{ touchAction: 'manipulation' }}
      >
        {/* Top Header HUD Bar */}
        <div
          id="ui-header"
          className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between p-4 pointer-events-none"
        >
          {/* Stage Indicator */}
          <div className="flex items-center gap-2 pointer-events-auto">
            <span
              id="stageDisplay"
              className="px-3 py-1 bg-amber-500/15 border border-amber-500/30 rounded-full text-amber-400 font-extrabold text-sm tracking-wider shadow-sm"
            >
              STAGE {stage}
            </span>
          </div>

          {/* Quick Actions (Sound & Reset) */}
          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              id="sound-toggle-btn"
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={toggleSound}
              aria-label={isMuted ? '開啟音效' : '靜音'}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-all backdrop-blur-sm active:scale-95 cursor-pointer"
            >
              {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <button
              id="restart-btn"
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={restartGame}
              aria-label="重新開始"
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-all backdrop-blur-sm active:scale-95 cursor-pointer"
            >
              <RotateCcw size={18} />
            </button>
          </div>
        </div>

        {/* Big Score Display in Center-Top */}
        <div
          id="score-overlay"
          className="absolute top-14 left-0 right-0 z-10 flex flex-col items-center pointer-events-none"
        >
          <div
            id="scoreDisplay"
            className="text-5xl font-black text-white tracking-tight drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)]"
          >
            {score}
          </div>
          {highScore > 0 && (
            <div className="flex items-center gap-1 mt-1 text-xs font-semibold text-amber-400/90 tracking-wide bg-black/30 px-2.5 py-0.5 rounded-full border border-amber-500/20">
              <Trophy size={12} className="text-amber-400" />
              <span>BEST {highScore}</span>
            </div>
          )}
        </div>

        {/* Canvas Engine */}
        <canvas
          id="gameCanvas"
          ref={canvasRef}
          width={CW}
          height={CH}
          onPointerDown={(e) => {
            e.preventDefault();
            handleAction();
          }}
          className="w-full h-full block touch-none cursor-pointer"
        />

        {/* Stage Clear Banner Toast */}
        {stageBanner && (
          <div className="absolute inset-0 z-30 flex items-center justify-center pointer-events-none animate-in fade-in zoom-in-95 duration-200">
            <div className="bg-gradient-to-r from-amber-600/90 via-orange-600/95 to-amber-600/90 backdrop-blur-md px-8 py-3.5 rounded-2xl border border-amber-300/40 shadow-2xl text-center">
              <p className="text-2xl font-black text-white tracking-wider drop-shadow-md">
                {stageBanner}
              </p>
            </div>
          </div>
        )}

        {/* Start Game Modal Overlay */}
        {gameState === 'START' && (
          <div
            id="start-overlay"
            onPointerDown={(e) => {
              e.preventDefault();
              handleAction();
            }}
            className="absolute inset-0 z-40 bg-black/75 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center cursor-pointer"
          >
            <div className="w-16 h-16 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center mb-4 shadow-lg text-amber-400">
              <Award size={36} />
            </div>
            <h1 className="text-3xl font-black text-white tracking-wide mb-2 drop-shadow-sm">
              飛刀擲木
            </h1>
            <p className="text-sm text-slate-300/90 max-w-xs mb-8 leading-relaxed">
              點擊螢幕或按 <kbd className="px-1.5 py-0.5 bg-white/15 rounded text-white font-mono text-xs">Space</kbd> 空白鍵發射飛刀。
              刺中旋轉原木，避開已存在的刀刃！
            </p>

            <button
              id="start-game-btn"
              type="button"
              className="w-full max-w-xs py-3.5 px-6 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-black font-extrabold text-base shadow-lg shadow-amber-500/25 transition-all transform active:scale-95 cursor-pointer"
            >
              開始遊戲
            </button>

            {highScore > 0 && (
              <p className="mt-5 text-xs text-amber-400/80 font-medium">
                歷史最高分：{highScore}
              </p>
            )}
          </div>
        )}

        {/* Game Over Modal Overlay */}
        {gameState === 'GAMEOVER' && (
          <div
            id="gameover-overlay"
            onPointerDown={(e) => {
              e.preventDefault();
              handleAction();
            }}
            className="absolute inset-0 z-40 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center animate-in fade-in duration-200 cursor-pointer"
          >
            <div className="px-4 py-1 rounded-full bg-red-500/20 border border-red-500/40 text-red-400 text-xs font-bold tracking-widest uppercase mb-3">
              挑戰失敗
            </div>
            <h2 className="text-4xl font-black text-red-500 tracking-tight mb-2 drop-shadow-sm">
              GAME OVER
            </h2>
            <p className="text-xs text-slate-400 mb-6">飛刀碰撞彈飛！</p>

            {/* Score Summary Box */}
            <div className="w-full max-w-xs bg-white/5 border border-white/10 rounded-xl p-4 mb-6 backdrop-blur-sm grid grid-cols-2 gap-4">
              <div className="text-center border-r border-white/10">
                <span className="text-xs text-slate-400 uppercase tracking-wider block mb-1">本次得分</span>
                <span className="text-2xl font-black text-white">{score}</span>
              </div>
              <div className="text-center">
                <span className="text-xs text-slate-400 uppercase tracking-wider block mb-1">歷史最高</span>
                <span className="text-2xl font-black text-amber-400">{highScore}</span>
              </div>
              <div className="col-span-2 pt-2 border-t border-white/5 text-xs text-slate-400">
                到達關卡：STAGE {stage}
              </div>
            </div>

            <button
              id="retry-game-btn"
              type="button"
              className="w-full max-w-xs py-3.5 px-6 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-black font-extrabold text-base shadow-lg shadow-amber-500/25 transition-all transform active:scale-95 cursor-pointer"
            >
              再次挑戰
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
