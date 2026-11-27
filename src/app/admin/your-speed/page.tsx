import { Suspense } from 'react'
import YourSpeedScreen from '@/features/admin/your-speed/overall/screen'

export default function YourSpeedPage() {
  return (
    <Suspense>
      <YourSpeedScreen />
    </Suspense>
  )
}
