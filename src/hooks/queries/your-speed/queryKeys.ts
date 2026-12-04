export const yourSpeedKeys = {
  all: ['your-speed'] as const,
  overview: () => [...yourSpeedKeys.all, 'overview'] as const,
  detail: (id: number) => [...yourSpeedKeys.all, 'detail', id] as const,
  traffic: (id: number, date: string) => [...yourSpeedKeys.all, 'traffic', id, date] as const,
  hourlyVolume: (id: number, date: string) => [...yourSpeedKeys.all, 'hourly-volume', id, date] as const,
  device: (id: number) => [...yourSpeedKeys.all, 'device', id] as const,
  alerts: (id: number, from: string, to: string) => [...yourSpeedKeys.all, 'alerts', id, from, to] as const,
} as const
