"use client"
import React from 'react'
import TitleSection from '@/components/section/TitleSection'
import { ProjectInfoModal } from '@/components/modal'
import OverallSection from '../components/OverallSection'

/** หน้า overall ของเมนู Your Speed (ระบบแสดงความเร็วยานพาหนะ) — โครงเดียวกับหน้า overall
 *  เมนูอื่น: `main-screen px-10` + section `mt-8 pb-8` */
const YourSpeedScreen: React.FC = () => {
  return (
    <div className='main-screen px-10'>
      <TitleSection
        title='Your Speed'
        subtitle='ระบบแสดงความเร็วและตรวจนับยานพาหนะ'
      />
      <section className='mt-8 pb-8'>
        <OverallSection />
      </section>
      <ProjectInfoModal />
    </div>
  )
}

export default React.memo(YourSpeedScreen)
