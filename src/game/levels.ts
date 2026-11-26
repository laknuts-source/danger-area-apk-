import type { SectorDef } from './types';

function createEmptyGrid(size: number, defaultFloor = 0): number[][] {
  const grid: number[][] = [];
  for (let y = 0; y < size; y++) {
    const row = new Array(size).fill(defaultFloor);
    grid.push(row);
  }
  return grid;
}

function addBorderWalls(grid: number[][], wallType: number) {
  const n = grid.length;
  for (let i = 0; i < n; i++) {
    grid[0][i] = wallType;
    grid[n - 1][i] = wallType;
    grid[i][0] = wallType;
    grid[i][n - 1] = wallType;
  }
}

function paintRoadRect(grid: number[][], x0: number, y0: number, x1: number, y1: number) {
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (grid[y]?.[x] === 0) grid[y][x] = -1;
    }
  }
}

function buildStructure(
  grid: number[][],
  x: number,
  y: number,
  w: number,
  h: number,
  wallType: number,
  doorSide: 'n' | 's' | 'e' | 'w' | 'all' = 'all'
) {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      const isEdge = xx === x || xx === x + w - 1 || yy === y || yy === y + h - 1;
      if (isEdge) {
        grid[yy][xx] = wallType;
      } else {
        grid[yy][xx] = 0;
      }
    }
  }
  const midX = x + Math.floor(w / 2);
  const midY = y + Math.floor(h / 2);
  if (doorSide === 'n' || doorSide === 'all') {
    grid[y][midX] = 0;
    grid[y][midX - 1] = 0;
  }
  if (doorSide === 's' || doorSide === 'all') {
    grid[y + h - 1][midX] = 0;
    grid[y + h - 1][midX - 1] = 0;
  }
  if (doorSide === 'w' || doorSide === 'all') {
    grid[midY][x] = 0;
    grid[midY - 1][x] = 0;
  }
  if (doorSide === 'e' || doorSide === 'all') {
    grid[midY][x + w - 1] = 0;
    grid[midY - 1][x + w - 1] = 0;
  }
}

function buildPillar(grid: number[][], x: number, y: number, w: number, h: number, wallType: number) {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      if (grid[yy]?.[xx] !== undefined) grid[yy][xx] = wallType;
    }
  }
}

function buildSector1(): SectorDef {
  const size = 44;
  const grid = createEmptyGrid(size, 0);
  addBorderWalls(grid, 1);

  // Wide outer highway loop for car cruising & ramming
  paintRoadRect(grid, 3, 3, size - 4, 7);
  paintRoadRect(grid, 3, size - 8, size - 4, size - 4);
  paintRoadRect(grid, 3, 3, 7, size - 4);
  paintRoadRect(grid, size - 8, 3, size - 4, size - 4);
  // Central cross avenues
  paintRoadRect(grid, 19, 3, 24, size - 4);
  paintRoadRect(grid, 3, 19, size - 4, 24);

  // Corner sci-fi outpost buildings with wide doors
  buildStructure(grid, 10, 10, 7, 7, 2, 'all');
  buildStructure(grid, 27, 10, 7, 7, 3, 'all');
  buildStructure(grid, 10, 27, 7, 7, 3, 'all');
  buildStructure(grid, 27, 27, 7, 7, 2, 'all');

  // Highway dividers / cover pillars
  buildPillar(grid, 13, 4, 2, 1, 4);
  buildPillar(grid, 29, 4, 2, 1, 4);
  buildPillar(grid, 13, 39, 2, 1, 4);
  buildPillar(grid, 29, 39, 2, 1, 4);

  return {
    id: 1,
    name: 'Sector 01 · Perimeter Highway',
    subtitle: 'Eliminate all 35 hostiles · Grab a street cruiser to scatter the vanguard',
    skyTop: '#070b18',
    skyBottom: '#1a2744',
    floorColor: '#161b26',
    roadColor: '#1f2533',
    fogColor: '#0e1526',
    grid,
    playerStart: { x: 5.5, y: 21.5, angle: 0 },
    carSpawns: [
      { x: 6.5, y: 17.5, angle: -Math.PI / 2, spriteIdx: 0, name: 'Crimson Hatch' },
      { x: 21.5, y: 6.0, angle: 0, spriteIdx: 11, name: 'Cruiser GT' },
      { x: 38.5, y: 21.5, angle: Math.PI / 2, spriteIdx: 17, name: 'Interceptor Police' },
      { x: 21.5, y: 38.5, angle: Math.PI, spriteIdx: 21, name: 'Viper Coupe' },
    ],
    enemyCountTarget: 35,
    hasShips: false,
    bossCount: 1,
  };
}

function buildSector2(): SectorDef {
  const size = 48;
  const grid = createEmptyGrid(size, 0);
  addBorderWalls(grid, 3);

  paintRoadRect(grid, 3, 3, size - 4, 7);
  paintRoadRect(grid, 3, size - 8, size - 4, size - 4);
  paintRoadRect(grid, 3, 3, 7, size - 4);
  paintRoadRect(grid, size - 8, 3, size - 4, size - 4);
  paintRoadRect(grid, 14, 14, 33, 33); // huge central bio-plaza!

  // Inner reactor bunkers around the plaza
  buildPillar(grid, 18, 18, 3, 3, 5);
  buildPillar(grid, 27, 18, 3, 3, 5);
  buildPillar(grid, 18, 27, 3, 3, 5);
  buildPillar(grid, 27, 27, 3, 3, 5);

  buildStructure(grid, 9, 9, 6, 6, 2, 'all');
  buildStructure(grid, 33, 9, 6, 6, 4, 'all');
  buildStructure(grid, 9, 33, 6, 6, 4, 'all');
  buildStructure(grid, 33, 33, 6, 6, 2, 'all');

  return {
    id: 2,
    name: 'Sector 02 · Bio-Reactor Yard',
    subtitle: 'Eliminate all 50 hostiles · Mutant swarms & scout saucers inbound',
    skyTop: '#05120f',
    skyBottom: '#13332b',
    floorColor: '#131d1b',
    roadColor: '#1b2826',
    fogColor: '#0c201b',
    grid,
    playerStart: { x: 5.5, y: 5.5, angle: 0.4 },
    carSpawns: [
      { x: 7.5, y: 5.5, angle: 0, spriteIdx: 5, name: 'Cobalt Turbo' },
      { x: 42.5, y: 6.5, angle: Math.PI / 2, spriteIdx: 15, name: 'Yellow Muscle' },
      { x: 24.0, y: 24.0, angle: -Math.PI / 2, spriteIdx: 16, name: 'Shadow Rover' },
      { x: 6.5, y: 42.5, angle: 0, spriteIdx: 2, name: 'Sunburst Rally' },
      { x: 42.5, y: 41.5, angle: Math.PI, spriteIdx: 18, name: 'Apex GT' },
    ],
    enemyCountTarget: 50,
    hasShips: true,
    bossCount: 1,
  };
}

function buildSector3(): SectorDef {
  const size = 52;
  const grid = createEmptyGrid(size, 0);
  addBorderWalls(grid, 4);

  paintRoadRect(grid, 3, 3, size - 4, 8);
  paintRoadRect(grid, 3, size - 9, size - 4, size - 4);
  paintRoadRect(grid, 3, 3, 8, size - 4);
  paintRoadRect(grid, size - 9, 3, size - 4, size - 4);
  paintRoadRect(grid, 22, 3, 29, size - 4);
  paintRoadRect(grid, 3, 22, size - 4, 29);

  buildStructure(grid, 11, 11, 8, 8, 6, 'all');
  buildStructure(grid, 33, 11, 8, 8, 6, 'all');
  buildStructure(grid, 11, 33, 8, 8, 6, 'all');
  buildStructure(grid, 33, 33, 8, 8, 6, 'all');

  buildPillar(grid, 25, 13, 2, 2, 5);
  buildPillar(grid, 25, 37, 2, 2, 5);
  buildPillar(grid, 13, 25, 2, 2, 5);
  buildPillar(grid, 37, 25, 2, 2, 5);

  return {
    id: 3,
    name: 'Sector 03 · Crimson',
    subtitle: 'Eliminate all 65 hostiles · Armored brutes & alien war-drones detected',
    skyTop: '#160608',
    skyBottom: '#3d1016',
    floorColor: '#1d1416',
    roadColor: '#281c1f',
    fogColor: '#260b0e',
    grid,
    playerStart: { x: 6.0, y: 26.0, angle: 0 },
    carSpawns: [
      { x: 7.5, y: 23.5, angle: 0, spriteIdx: 16, name: 'Armored Bat-Rover' },
      { x: 26.0, y: 6.0, angle: 0, spriteIdx: 9, name: 'Boss Mustang' },
      { x: 45.5, y: 26.0, angle: Math.PI / 2, spriteIdx: 20, name: 'Daytona 228' },
      { x: 26.0, y: 45.5, angle: Math.PI, spriteIdx: 17, name: 'Enforcer Squad' },
      { x: 26.0, y: 26.0, angle: 0, spriteIdx: 23, name: 'Solaris Supercar' },
    ],
    enemyCountTarget: 65,
    hasShips: true,
    bossCount: 1,
  };
}

function buildSector4(): SectorDef {
  const size = 56;
  const grid = createEmptyGrid(size, 0);
  addBorderWalls(grid, 2);

  // Triple-lane orbital runway + perimeter
  paintRoadRect(grid, 3, 3, size - 4, 8);
  paintRoadRect(grid, 3, size - 9, size - 4, size - 4);
  paintRoadRect(grid, 3, 3, 8, size - 4);
  paintRoadRect(grid, size - 9, 3, size - 4, size - 4);
  paintRoadRect(grid, 12, 23, size - 13, 32);
  paintRoadRect(grid, 23, 12, 32, size - 13);

  buildStructure(grid, 11, 11, 9, 9, 1, 'all');
  buildStructure(grid, 36, 11, 9, 9, 3, 'all');
  buildStructure(grid, 11, 36, 9, 9, 3, 'all');
  buildStructure(grid, 36, 36, 9, 9, 1, 'all');

  buildPillar(grid, 27, 27, 2, 2, 5);

  return {
    id: 4,
    name: 'Sector 04 · Skyport',
    subtitle: 'Eliminate all 80 hostiles · Heavy alien starfleet patrolling overhead',
    skyTop: '#040614',
    skyBottom: '#161b40',
    floorColor: '#121624',
    roadColor: '#1d2236',
    fogColor: '#0b0f26',
    grid,
    playerStart: { x: 5.5, y: 5.5, angle: 0.78 },
    carSpawns: [
      { x: 8.0, y: 5.5, angle: 0, spriteIdx: 18, name: 'Apex Drift' },
      { x: 49.5, y: 6.5, angle: Math.PI / 2, spriteIdx: 23, name: 'Nova Hypercar' },
      { x: 27.5, y: 5.5, angle: 0, spriteIdx: 12, name: 'Crimson Sedan' },
      { x: 5.5, y: 49.5, angle: -Math.PI / 2, spriteIdx: 16, name: 'Stealth Interceptor' },
      { x: 49.5, y: 49.5, angle: Math.PI, spriteIdx: 10, name: 'Stingray Red' },
      { x: 28.0, y: 31.0, angle: 0, spriteIdx: 1, name: 'Arctic Hatch' },
    ],
    enemyCountTarget: 80,
    hasShips: true,
    bossCount: 1,
  };
}

function buildSector5(): SectorDef {
  const size = 60;
  const grid = createEmptyGrid(size, 0);
  addBorderWalls(grid, 6);

  paintRoadRect(grid, 3, 3, size - 4, 8);
  paintRoadRect(grid, 3, size - 9, size - 4, size - 4);
  paintRoadRect(grid, 3, 3, 8, size - 4);
  paintRoadRect(grid, size - 9, 3, size - 4, size - 4);
  paintRoadRect(grid, 14, 14, size - 15, size - 15);

  // Citadel monolith pillars inside giant final battleground
  buildPillar(grid, 19, 19, 3, 3, 6);
  buildPillar(grid, 38, 19, 3, 3, 6);
  buildPillar(grid, 19, 38, 3, 3, 6);
  buildPillar(grid, 38, 38, 3, 3, 6);
  buildPillar(grid, 28, 28, 4, 4, 5);

  buildStructure(grid, 10, 26, 6, 8, 4, 'all');
  buildStructure(grid, 44, 26, 6, 8, 4, 'all');

  return {
    id: 5,
    name: 'Sector 05 · Danger Area',
    subtitle: 'Final Mission · Wipe out all 100 enemies & Alien Overlords',
    skyTop: '#140305',
    skyBottom: '#4a0b12',
    floorColor: '#1a1014',
    roadColor: '#29151c',
    fogColor: '#24070c',
    grid,
    playerStart: { x: 6.0, y: 30.0, angle: 0 },
    carSpawns: [
      { x: 7.5, y: 27.0, angle: 0, spriteIdx: 16, name: 'Armored Bat-Rover' },
      { x: 7.5, y: 33.0, angle: 0, spriteIdx: 23, name: 'Solaris Hypercar' },
      { x: 30.0, y: 6.0, angle: 0, spriteIdx: 17, name: 'Enforcer Cruiser' },
      { x: 53.0, y: 30.0, angle: Math.PI / 2, spriteIdx: 20, name: 'Daytona 228' },
      { x: 30.0, y: 53.0, angle: Math.PI, spriteIdx: 9, name: 'Boss Mustang' },
      { x: 16.5, y: 16.5, angle: 0.78, spriteIdx: 18, name: 'Apex Drift' },
      { x: 43.5, y: 43.5, angle: -2.35, spriteIdx: 10, name: 'Crimson Stingray' },
    ],
    enemyCountTarget: 100,
    hasShips: true,
    bossCount: 2,
  };
}

export const SECTORS: SectorDef[] = [
  buildSector1(),
  buildSector2(),
  buildSector3(),
  buildSector4(),
  buildSector5(),
];
