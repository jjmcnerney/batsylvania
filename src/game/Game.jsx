import { useRef, useEffect, useCallback, useState } from 'react';
import { TILE, SCREEN_TILES_X, SCREEN_TILES_Y, KEYS } from '../constants';
import { LEVELS, TOTAL_LEVELS } from '../maps';
import { GameEngine } from './engine';
import { render } from './renderer';

// Fixed logical resolution: 32 tiles wide × 32px = 1024, 4:3 → 768 tall
const GAME_WIDTH = 1024;
const GAME_HEIGHT = 768;

export default function Game() {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const keysRef = useRef({});
  const justPressedRef = useRef({});
  const animFrameRef = useRef(null);
  const [level, setLevel] = useState(1);
  const [gameState, setGameState] = useState('playing');
  const [showWeaponSelect, setShowWeaponSelect] = useState(false);

  const initLevel = useCallback((lvl, keepProgress = false) => {
    const levelDef = LEVELS[lvl];
    if (!levelDef) {
      console.error(`Level ${lvl} not found in LEVELS registry`);
      return;
    }
    const { map, enemies } = levelDef;

    // Save progression from current player
    let savedProgress = null;
    if (keepProgress && engineRef.current) {
      const old = engineRef.current.player;
      savedProgress = {
        hasDoubleJump: old.hasDoubleJump,
        ownedWeapons: [...old.ownedWeapons],
        secondaryWeapon: old.secondaryWeapon,
      };
    }

    engineRef.current = new GameEngine(map, enemies);
    engineRef.current.level = lvl;

    // Restore progression
    if (savedProgress) {
      const p = engineRef.current.player;
      p.hasDoubleJump = savedProgress.hasDoubleJump;
      p.ownedWeapons = savedProgress.ownedWeapons;
      p.secondaryWeapon = savedProgress.secondaryWeapon;
    }
  }, []);

  useEffect(() => {
    initLevel(1);
  }, [initLevel]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    // Lock canvas to fixed logical resolution
    canvas.width = GAME_WIDTH;
    canvas.height = GAME_HEIGHT;

    // Scale canvas to fit the viewport while maintaining 4:3 aspect ratio
    const resizeCanvas = () => {
      const scaleX = window.innerWidth / GAME_WIDTH;
      const scaleY = window.innerHeight / GAME_HEIGHT;
      const scale = Math.min(scaleX, scaleY);
      canvas.style.width = `${GAME_WIDTH * scale}px`;
      canvas.style.height = `${GAME_HEIGHT * scale}px`;
      canvas.style.margin = 'auto';
      canvas.style.display = 'block';
      canvas.style.imageRendering = 'pixelated';
      // Center vertically/horizontally
      const container = canvas.parentElement;
      if (container) {
        container.style.background = '#000';
      }
    };

    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    const handleKeyDown = (e) => {
      const key = e.key.toLowerCase();
      keysRef.current[key] = true;
      justPressedRef.current[key] = true;

      // Queue a jump request on the player (persists until consumed or key released)
      if (key === 'w') {
        engineRef.current.player.jumpRequested = true;
      }

      // Weapon switching handled in engine via Q key

      // Restart
      if (key === 'r' && gameState === 'gameover') {
        initLevel(1);
        setGameState('playing');
        setLevel(1);
      }

      // Next level — preserve progression
      if ((key === 'enter' || key === ' ') && gameState === 'levelcomplete') {
        const nextLevel = level + 1;
        if (nextLevel <= TOTAL_LEVELS) {
          initLevel(nextLevel, true);
          setLevel(nextLevel);
          setGameState('playing');
        }
      }

      // Prevent scrolling
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
        e.preventDefault();
      }
    };

    const handleKeyUp = (e) => {
      keysRef.current[e.key.toLowerCase()] = false;
      // Clear jump request when key is released
      if (e.key.toLowerCase() === 'w') {
        engineRef.current.player.jumpRequested = false;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    let lastTime = 0;
    const gameLoop = (timestamp) => {
      const delta = timestamp - lastTime;
      lastTime = timestamp;

      if (delta < 100) {
        const engine = engineRef.current;
        const keys = keysRef.current;
        const justPressed = justPressedRef.current;

        engine.update(keys, justPressed);

        // Clear just-pressed for next frame
        justPressedRef.current = {};

        if (engine.gameOver) {
          setGameState('gameover');
        } else if (engine.levelComplete) {
          setGameState('levelcomplete');
        }

        render(ctx, engine, GAME_WIDTH, GAME_HEIGHT);
      }

      animFrameRef.current = requestAnimationFrame(gameLoop);
    };

    animFrameRef.current = requestAnimationFrame(gameLoop);

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [gameState, level, initLevel]);

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden', background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <canvas
        ref={canvasRef}
        style={{ imageRendering: 'pixelated' }}
      />
    </div>
  );
}
