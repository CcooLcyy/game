import { mine, processing, upgradeCosts } from './config.ts'
import { createGame, type GameState } from './game.ts'

export const saveKey = 'deep-drilling-save'
const saveVersion = 1

function isNumberInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
}

function isGameState(value: unknown): value is GameState {
  if (typeof value !== 'object' || value === null) return false

  const game = value as Partial<GameState>
  return isNumberInRange(game.depth, 0, Number.MAX_SAFE_INTEGER - 10)
    && isNumberInRange(game.ore, 0, Number.MAX_SAFE_INTEGER) && Number.isInteger(game.ore)
    && isNumberInRange(game.copper, 0, Number.MAX_SAFE_INTEGER) && Number.isInteger(game.copper)
    && isNumberInRange(game.parts, 0, Number.MAX_SAFE_INTEGER) && Number.isInteger(game.parts)
    && isNumberInRange(game.drillLevel, 0, upgradeCosts.length) && Number.isInteger(game.drillLevel)
    && isNumberInRange(game.sorterLevel, 0, upgradeCosts.length) && Number.isInteger(game.sorterLevel)
    && isNumberInRange(game.processorProgress, 0, processing.secondsPerPart)
    && isNumberInRange(game.mineProgress, 0, mine.secondsPerCycle)
    && typeof game.processorActive === 'boolean'
    && typeof game.mineBuilt === 'boolean'
    && typeof game.mineDelivered === 'boolean'
}

export function readGame(serialized: string | null): GameState | null {
  if (serialized === null) return null

  try {
    const saved = JSON.parse(serialized)
    return saved?.version === saveVersion && isGameState(saved.game) ? saved.game : null
  } catch {
    return null
  }
}

export function loadGame(): GameState {
  try {
    return readGame(localStorage.getItem(saveKey)) ?? createGame()
  } catch {
    return createGame()
  }
}

export function saveGame(game: GameState): boolean {
  try {
    localStorage.setItem(saveKey, JSON.stringify({ version: saveVersion, game }))
    return true
  } catch {
    return false
  }
}
