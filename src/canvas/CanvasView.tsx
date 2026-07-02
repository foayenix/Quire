import { ReactFlow, Background, BackgroundVariant, ReactFlowProvider } from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useApp, setUI } from '../store'
import { TopBar, TopBarText } from '../components/TopBar'
import { Toolbar } from './Toolbar'
import { EmptyState } from './EmptyState'

function CanvasInner() {
  const app = useApp()
  const hasContent = app.sources.length > 0 || app.blocks.length > 0

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', background: 'var(--field)' }}>
      <ReactFlow
        nodes={[]}
        edges={[]}
        proOptions={{ hideAttribution: true }}
        minZoom={0.1}
        maxZoom={2.5}
        style={{ background: 'var(--field)' }}
      >
        <Background variant={BackgroundVariant.Dots} gap={24} size={1} color="rgba(42,37,30,.05)" />
      </ReactFlow>

      <TopBar
        title={app.thesis.title || 'Untitled thesis'}
        titlePlaceholder={!app.thesis.title}
        right={<TopBarText>Library</TopBarText>}
      />

      {!hasContent && <EmptyState />}

      <Toolbar
        hasContent={hasContent}
        activeTool={app.ui.activeTool}
        onThread={() => setUI((u) => ({ activeTool: u.activeTool === 'thread' ? null : 'thread' }))}
      />
    </div>
  )
}

export function CanvasView() {
  return (
    <ReactFlowProvider>
      <CanvasInner />
    </ReactFlowProvider>
  )
}
