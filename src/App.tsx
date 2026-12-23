import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { DashboardPage } from '@/pages/DashboardPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { ImportPage } from '@/pages/ImportPage'
import { AutoClipPage } from '@/pages/AutoClipPage'
import { EditorPage } from '@/pages/EditorPage'
import { ExportPage } from '@/pages/ExportPage'
import { BriefPage } from '@/pages/BriefPage'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<DashboardPage />} />
          <Route path="import" element={<ImportPage />} />
          <Route path="brief" element={<BriefPage />} />
          <Route path="auto-clip" element={<AutoClipPage />} />
          <Route path="editor" element={<EditorPage />} />
          <Route path="export" element={<ExportPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
