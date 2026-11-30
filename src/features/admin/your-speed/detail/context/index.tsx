"use client"
import { createContext, useContext, useState } from 'react'

export interface ContextProps {
  solutionId: string
  currentTab: 'OVERALL' | 'TRAFFIC' | 'DEVICE'
  setCurrentTab: (value: 'OVERALL' | 'TRAFFIC' | 'DEVICE') => void
}

export interface PageProviderProps {
  solutionId: string
  children: React.ReactNode
}

export const DetailContext = createContext<ContextProps | null>(null)

export const DetailProvider = (props: PageProviderProps) => {
  const { children, solutionId } = props
  const [currentTab, setCurrentTab] = useState<'OVERALL' | 'TRAFFIC' | 'DEVICE'>('OVERALL')

  return (
    <DetailContext.Provider
      value={{
        solutionId,
        currentTab,
        setCurrentTab
      }}
    >
      {children}
    </DetailContext.Provider>
  )
}

export const useDetailContext = () => {
  const context = useContext(DetailContext)
  if (!context) throw new Error('useDetailContext must be used within a DetailProvider')
  return context
}
