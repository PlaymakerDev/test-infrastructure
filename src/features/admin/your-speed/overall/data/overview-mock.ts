interface PowerChip {
  label: string
  unit: string
  key: 'amp' | 'watt' | 'batt' | 'temp'
}

export const POWER_CHIPS: PowerChip[] = [
  { label: 'Amp', unit: 'A (แผงโซลาร์)', key: 'amp' },
  { label: 'Watt', unit: 'W (แผงโซลาร์)', key: 'watt' },
  { label: 'Batt', unit: 'V (แบตเตอรี่)', key: 'batt' },
  { label: 'Temp', unit: '°C', key: 'temp' },
]