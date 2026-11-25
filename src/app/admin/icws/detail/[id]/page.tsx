"use client"
import React from 'react'
import { useParams, notFound } from 'next/navigation'
import IcwsDetailScreen from '@/features/admin/icws/detail/screen'

const IcwsDetailPage = () => {
  const params = useParams()
  const id = Array.isArray(params.id) ? params.id[0] : params.id

  if (!id) notFound()

  return <IcwsDetailScreen id={id} />
}

export default React.memo(IcwsDetailPage)
