import { equipment, geology, mine, processing, upgradeCosts } from './config.ts'

export interface GameState {
  depth: number
  ore: number
  copper: number
  parts: number
  drillLevel: number
  sorterLevel: number
  processorActive: boolean
  processorProgress: number
  mineBuilt: boolean
  mineProgress: number
  mineDelivered: boolean
}

export type Equipment = 'drill' | 'sorter'

const epsilon = 1e-9

export function createGame(): GameState {
  return {
    depth: 0,
    ore: 0,
    copper: 0,
    parts: 0,
    drillLevel: 0,
    sorterLevel: 0,
    processorActive: false,
    processorProgress: 0,
    mineBuilt: false,
    mineProgress: 0,
    mineDelivered: false,
  }
}

export function drillSpeed(level: number): number {
  return equipment.drill.baseSpeed + equipment.drill.speedPerLevel * level
}

export function orePerBatch(level: number): number {
  return geology.orePerBatch + equipment.sorter.orePerLevel * level
}

export function copperPerBatch(level: number): number {
  return geology.copperPerBatch + equipment.sorter.copperPerLevel * level
}

export function nextUpgradeCost(level: number): number | undefined {
  return upgradeCosts[level]
}

export function lastBatchDepth(depth: number): number {
  return Math.floor(depth / geology.batchDistance) * geology.batchDistance
}

export function buyUpgrade(game: GameState, type: Equipment): boolean {
  const levelKey = type === 'drill' ? 'drillLevel' : 'sorterLevel'
  const cost = nextUpgradeCost(game[levelKey])
  if (cost === undefined || game.ore < cost) return false

  game.ore -= cost
  game[levelKey]++
  return true
}

export function toggleProcessor(game: GameState): boolean {
  if (game.depth < geology.copperDepth) return false

  game.processorActive = !game.processorActive
  return true
}

export function buildMine(game: GameState): boolean {
  if (game.depth < geology.copperDepth || game.mineBuilt || game.parts < mine.partCost) {
    return false
  }

  game.parts -= mine.partCost
  game.mineBuilt = true
  return true
}

function advanceWorkstations(game: GameState, seconds: number): void {
  if (game.processorActive && game.copper >= processing.copperCost) {
    const progress = game.processorProgress + seconds
    const cycles = Math.min(
      Math.floor((progress + epsilon) / processing.secondsPerPart),
      Math.floor(game.copper / processing.copperCost),
    )

    game.copper -= cycles * processing.copperCost
    game.parts += cycles
    game.processorProgress = game.copper >= processing.copperCost
      ? Math.max(0, progress - cycles * processing.secondsPerPart)
      : 0
  }

  if (game.mineBuilt) {
    const progress = game.mineProgress + seconds
    const cycles = Math.floor((progress + epsilon) / mine.secondsPerCycle)

    game.ore += cycles * mine.orePerCycle
    game.mineProgress = Math.max(0, progress - cycles * mine.secondsPerCycle)
    game.mineDelivered ||= cycles > 0
  }
}

export function advanceGame(game: GameState, elapsed: number): void {
  if (!Number.isFinite(elapsed) || elapsed <= 0) return

  const speed = drillSpeed(game.drillLevel)
  let remaining = elapsed

  // 每批收益在跨过对应深度时入账，加工只能使用已经入库的铜矿。
  while (remaining > 0) {
    const nextDepth = lastBatchDepth(game.depth) + geology.batchDistance
    const timeToBatch = (nextDepth - game.depth) / speed
    const reachesBatch = remaining + epsilon >= timeToBatch
    const seconds = reachesBatch ? Math.min(remaining, timeToBatch) : remaining

    advanceWorkstations(game, seconds)

    if (!reachesBatch) {
      game.depth += speed * seconds
      break
    }

    game.depth = nextDepth
    game.ore += orePerBatch(game.sorterLevel)
    if (nextDepth > geology.copperDepth) {
      game.copper += copperPerBatch(game.sorterLevel)
    }
    remaining -= seconds
  }
}
