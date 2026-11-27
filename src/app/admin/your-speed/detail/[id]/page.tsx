"use client"
import React from 'react'
import { useParams, notFound } from 'next/navigation'
import YourSpeedDetailScreen from '@/features/admin/your-speed/detail/screen'

const YourSpeedDetailPage = () => {
  const params = useParams()
  const id = Array.isArray(params.id) ? params.id[0] : params.id

  if (!id) notFound()

  return <YourSpeedDetailScreen id={id} />
}

export default React.memo(YourSpeedDetailPage)
