import { version } from '../package.json'
import { equipment, geology, mine, processing } from './config.ts'
import {
  advanceGame,
  buildMine,
  buyUpgrade,
  copperPerBatch,
  drillSpeed,
  lastBatchDepth,
  nextUpgradeCost,
  orePerBatch,
  toggleProcessor,
} from './game.ts'
import { loadGame, readGame, saveGame, saveKey } from './save.ts'
import './style.css'

function element<T extends HTMLElement = HTMLElement>(id: string): T {
  return document.getElementById(id) as T
}

function setText(target: HTMLElement, text: string): void {
  if (target.textContent !== text) target.textContent = text
}

const number = new Intl.NumberFormat('zh-CN')
const metrePixels = 8
const texturePeriod = 48
let game = loadGame()

const depth = element('depth')
const speed = element('speed')
const layer = element('layer')
const wellView = element('well-view')
const texture = element('rock-texture')
const ruler = element('ruler')
const batchLabel = element('batch-label')
const batchProgress = element('batch-progress')
const goalTitle = element('goal-title')
const goalText = element('goal-text')
const saveStatus = element('save-status')

const ore = element('ore')
const copper = element('copper')
const parts = element('parts')
const copperItem = element('copper-item')
const partsItem = element('parts-item')

const drillButton = element<HTMLButtonElement>('upgrade-drill')
const drillName = element('drill-name')
const drillDetail = element('drill-detail')
const drillCost = element('drill-cost')
const sorterButton = element<HTMLButtonElement>('upgrade-sorter')
const sorterName = element('sorter-name')
const sorterDetail = element('sorter-detail')
const sorterCost = element('sorter-cost')
const upgradeNotice = element('upgrade-notice')

const productionLabel = element('production-label')
const productionLocked = element('production-locked')
const productionActions = element('production-actions')
const processorButton = element<HTMLButtonElement>('processor')
const processorLabel = element('processor-label')
const processorDetail = element('processor-detail')
const processorStatus = element('processor-status')
const mineButton = element<HTMLButtonElement>('build-mine')
const mineLabel = element('mine-label')
const mineDetail = element('mine-detail')
const mineCost = element('mine-cost')
const productionNotice = element('production-notice')

const markers = Array.from({ length: 8 }, (_, index) => {
  const offset = (index - 3) * geology.batchDistance
  const marker = document.createElement('span')
  marker.className = 'ruler-marker'
  marker.style.top = String(offset * metrePixels) + 'px'
  ruler.append(marker)
  return { offset, marker }
})

element('version').textContent = 'v' + version
productionLabel.textContent = geology.copperDepth + ' 米解锁'
processorDetail.textContent = processing.copperCost + ' 铜矿 → 1 零件 / ' + processing.secondsPerPart + ' 秒'
let lastRulerDepth = -1

function renderWell(): void {
  const batchDepth = lastBatchDepth(game.depth)
  const batchProgress = (game.depth - batchDepth) * metrePixels
  const textureOffset = (game.depth * metrePixels) % texturePeriod

  if (batchDepth !== lastRulerDepth) {
    for (const { offset, marker } of markers) {
      const markerDepth = batchDepth + offset
      marker.hidden = markerDepth < 0
      if (markerDepth >= 0) marker.textContent = number.format(markerDepth) + ' 米'
    }

    lastRulerDepth = batchDepth
  }

  ruler.style.transform = 'translate3d(0, ' + -batchProgress + 'px, 0)'
  texture.style.transform = 'translate3d(0, ' + -textureOffset + 'px, 0)'
}

function renderUpgradeControls(copperUnlocked: boolean): void {
  const nextDrillCost = nextUpgradeCost(game.drillLevel)
  const nextSorterCost = nextUpgradeCost(game.sorterLevel)
  const currentSpeed = drillSpeed(game.drillLevel).toFixed(1)
  const nextSpeed = drillSpeed(game.drillLevel + 1).toFixed(1)
  const currentOre = orePerBatch(game.sorterLevel)
  const nextOre = orePerBatch(game.sorterLevel + 1)

  setText(drillName, equipment.drill.upgrade + ' · ' + equipment.drill.name + ' ' + game.drillLevel + ' 级')
  setText(drillDetail, '钻速 ' + currentSpeed + (nextDrillCost === undefined ? '' : ' → ' + nextSpeed) + ' 米/秒')
  setText(drillCost, nextDrillCost === undefined ? '最高等级' : number.format(nextDrillCost) + ' 普通矿石')
  drillButton.disabled = nextDrillCost === undefined || game.ore < nextDrillCost

  setText(sorterName, game.sorterLevel === 0 ? '加装分选机' : equipment.sorter.upgrade + ' · ' + game.sorterLevel + ' 级')
  const orePreview = nextSorterCost === undefined ? String(currentOre) : currentOre + ' → ' + nextOre
  setText(sorterDetail, '普通矿石 ' + orePreview + ' 份/批' + (copperUnlocked && nextSorterCost !== undefined ? ' · 铜矿 +'
    + equipment.sorter.copperPerLevel + ' 份/批' : ''))
  setText(sorterCost, nextSorterCost === undefined ? '最高等级' : number.format(nextSorterCost) + ' 普通矿石')
  sorterButton.disabled = nextSorterCost === undefined || game.ore < nextSorterCost
}

function renderProductionControls(): void {
  setText(processorLabel, game.processorActive ? '暂停铜矿加工' : '启动铜矿加工')
  if (!game.processorActive) {
    setText(processorStatus, game.processorProgress > 0 ? '已暂停' : '待启动')
  } else if (game.copper < processing.copperCost) {
    setText(processorStatus, '等待铜矿')
  } else {
    const timeLeft = Math.ceil(processing.secondsPerPart - game.processorProgress)
    setText(processorStatus, '加工中 · ' + timeLeft + ' 秒')
  }

  setText(mineLabel, game.mineBuilt ? '采矿站已建成' : '建造采矿站')
  setText(mineDetail, '每 ' + mine.secondsPerCycle + ' 秒供应 ' + mine.orePerCycle + ' 份普通矿石')
  setText(mineCost, game.mineBuilt ? (game.mineDelivered ? '供料中' : '准备供料') : mine.partCost + ' 零件')
  mineButton.disabled = game.mineBuilt || game.parts < mine.partCost
}

function renderStats(): void {
  const copperUnlocked = game.depth >= geology.copperDepth
  const batchMetres = game.depth - lastBatchDepth(game.depth)
  const batchTenths = Math.floor(batchMetres * 10) / 10
  const depthTenths = Math.floor(game.depth * 10) / 10

  setText(depth, depthTenths.toFixed(1))
  setText(speed, drillSpeed(game.drillLevel).toFixed(1))
  setText(layer, copperUnlocked ? '铜矿层' : '普通岩层')
  const stratum = copperUnlocked ? 'copper' : 'ore'
  if (wellView.dataset.stratum !== stratum) wellView.dataset.stratum = stratum

  setText(batchLabel, batchTenths + ' / ' + geology.batchDistance + ' 米')
  batchProgress.style.transform = 'scaleX(' + batchMetres / geology.batchDistance + ')'

  setText(ore, number.format(game.ore))
  setText(copper, copperUnlocked ? number.format(game.copper) : '—')
  setText(parts, copperUnlocked ? number.format(game.parts) : '—')
  copperItem.dataset.locked = String(!copperUnlocked)
  partsItem.dataset.locked = String(!copperUnlocked)

  renderUpgradeControls(copperUnlocked)
  productionLocked.hidden = copperUnlocked
  productionActions.hidden = !copperUnlocked
  setText(productionLabel, copperUnlocked ? (game.mineDelivered ? '持续生产' : '已解锁') : geology.copperDepth + ' 米解锁')

  if (copperUnlocked) renderProductionControls()

  if (game.mineDelivered) {
    setText(goalTitle, '首个目标完成')
    setText(goalText, '采矿站已开始供料，主钻头继续下钻。')
  } else {
    setText(goalTitle, '当前目标')
    if (!copperUnlocked) {
      setText(goalText, '钻至 ' + geology.copperDepth + ' 米，解锁铜矿')
    } else if (game.mineBuilt) {
      setText(goalText, '等待采矿站送来第一批矿石')
    } else {
      setText(goalText, '用 ' + mine.partCost + ' 个零件建造采矿站')
    }
  }
}

const saveInterval = 3000
const statsInterval = 100
let lastStep = performance.now()
let lastSave = lastStep
let lastRender = lastStep
let frame: number | null = null

function stepTo(now: number): void {
  advanceGame(game, (now - lastStep) / 1000)
  lastStep = Math.max(now, lastStep)
}

function persist(now: number): void {
  const saved = saveGame(game)
  saveStatus.dataset.error = String(!saved)
  setText(saveStatus, saved ? '本地存档' : '无法本地存档')
  lastSave = now
}

function redraw(): void {
  renderWell()
  renderStats()
}

function update(now: number): void {
  stepTo(now)
  renderWell()
  if (now - lastRender >= statsInterval) {
    renderStats()
    lastRender = now
  }
  if (now - lastSave >= saveInterval) persist(now)
  frame = requestAnimationFrame(update)
}

function resume(): void {
  if (frame !== null || document.hidden) return
  lastStep = performance.now()
  lastRender = lastStep
  redraw()
  frame = requestAnimationFrame(update)
}

function suspend(): void {
  if (frame === null) return

  const now = performance.now()
  cancelAnimationFrame(frame)
  frame = null
  stepTo(now)
  persist(now)
}

function act(action: () => boolean, notice: HTMLElement, message: () => string): void {
  const now = performance.now()
  if (frame !== null) stepTo(now)
  if (action()) {
    setText(notice, message())
    persist(now)
  }
  redraw()
}

drillButton.addEventListener('click', () => {
  act(() => buyUpgrade(game, 'drill'), upgradeNotice, () => '钻速已提高至 ' + drillSpeed(game.drillLevel).toFixed(1) + ' 米/秒。')
})

sorterButton.addEventListener('click', () => {
  act(() => buyUpgrade(game, 'sorter'), upgradeNotice, () => '每批可回收 ' + orePerBatch(game.sorterLevel) + ' 份普通矿石。')
})

processorButton.addEventListener('click', () => {
  act(() => toggleProcessor(game), productionNotice, () => game.processorActive ? '铜矿加工已启动。' : '铜矿加工已暂停。')
})

mineButton.addEventListener('click', () => {
  act(() => buildMine(game), productionNotice, () => '采矿站建成，正在准备第一批矿石。')
})

document.addEventListener('visibilitychange', () => {
  if (document.hidden) suspend()
  else resume()
})
window.addEventListener('pagehide', suspend)
window.addEventListener('pageshow', resume)
window.addEventListener('storage', (event) => {
  if (event.key !== saveKey || localStorage.getItem(saveKey) !== event.newValue) return
  const incoming = readGame(event.newValue)
  if (!incoming) return

  game = incoming
  lastStep = performance.now()
  lastSave = lastStep
  redraw()
})

persist(lastStep)
redraw()
resume()
