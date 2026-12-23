import { useNavigate } from 'react-router-dom'
import { HeroBanner } from '@/components/dashboard/HeroBanner'
import { FeatureGrid } from '@/components/dashboard/FeatureGrid'

export function DashboardPage() {
  const navigate = useNavigate()

  return (
    <div className="space-y-6 sm:space-y-8">
      <HeroBanner onStart={() => navigate('/import')} />
      <FeatureGrid />
    </div>
  )
}
