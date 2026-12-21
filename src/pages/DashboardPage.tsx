import { useRef } from 'react'
import { HeroBanner } from '@/components/dashboard/HeroBanner'
import { QuickStats } from '@/components/dashboard/QuickStats'
import { FeatureGrid } from '@/components/dashboard/FeatureGrid'
import { RoadmapProgress } from '@/components/dashboard/RoadmapProgress'

export function DashboardPage() {
  const featuresRef = useRef<HTMLDivElement>(null)

  const scrollToFeatures = () => {
    featuresRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      <HeroBanner onStart={scrollToFeatures} />
      <QuickStats />
      <div ref={featuresRef}>
        <FeatureGrid />
      </div>
      <RoadmapProgress />
    </div>
  )
}
