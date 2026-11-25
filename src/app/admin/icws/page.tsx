import { Suspense } from 'react'
import IcwsScreen from '@/features/admin/icws/overall/screen'

export default function IcwsPage() {
  return (
    <Suspense>
      <IcwsScreen />
    </Suspense>
  )
}
