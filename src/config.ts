export const equipment = {
  drill: {
    name: '钻头',
    upgrade: '升级钻头',
    baseSpeed: 1,
    speedPerLevel: 0.6,
  },
  sorter: {
    name: '分选机',
    upgrade: '升级分选机',
    orePerLevel: 8,
    copperPerLevel: 3,
  },
} as const

export const upgradeCosts = [20, 50, 125, 315, 790, 1980, 4950] as const

export const geology = {
  batchDistance: 10,
  copperDepth: 100,
  orePerBatch: 10,
  copperPerBatch: 4,
} as const

export const processing = {
  copperCost: 8,
  secondsPerPart: 4,
} as const

export const mine = {
  partCost: 2,
  orePerCycle: 2,
  secondsPerCycle: 2,
} as const
