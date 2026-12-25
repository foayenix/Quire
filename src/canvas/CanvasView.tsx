import { useEffect, useMemo, useCallback } from 'react'
import {
  ReactFlow,
  Background,
  BackgroundVariant,
  ReactFlowProvider,
  useNodesState,
  useReactFlow,
  type Node,
  type NodeTypes,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { useApp, setState, setUI, getState, newId, type AppState } from '../store'
import {freeSpot,showPlan} from '../model/work'
import { TopBar, TopBarText } from '../components/TopBar'
import { Toolbar } from './Toolbar'
import { EmptyState } from './EmptyState'
import { ZoomControl } from './ZoomControl'
import { SpineTab } from './SpineTab'
import { SourceCardNode } from './nodes/SourceCardNode'
import { WritingBlockNode } from './nodes/WritingBlockNode'
import { QuoteCardNode } from './nodes/QuoteCardNode'
import { VoiceNoteNode } from './nodes/VoiceNoteNode'
import { RegionLabelNode } from './nodes/RegionLabelNode'
import { SavedIndicator } from './SavedIndicator'
import { ThemeToggle } from '../components/ThemeToggle'
import { SpinePanel } from './SpinePanel'
import { ReviewPanel } from '../review/ReviewPanel'
import { runReview } from '../review/runReview'
import { MapLayer } from './MapLayer'
import { useMapMode } from './mapMode'
import { BlockEditor } from '../modals/BlockEditor'
import { beginImport } from '../modals/ImportModal'
import { ViewportPortal } from '@xyflow/react'
import { OnboardingCoach, OnboardingPayoff } from '../onboarding/Onboarding'
import { ThreadLayer, clearStitchSelection } from './ThreadLayer'
import { DragCiteLayer } from './DragCiteLayer'

const nodeTypes: NodeTypes = {
  source: SourceCardNode,
  block: WritingBlockNode,
  quote: QuoteCardNode,
  voice: VoiceNoteNode,
  region: RegionLabelNode,
}

function buildNodes(app: AppState): Node[] {
  return [
    ...app.regions.map<Node>((r) => ({
      id: r.id,
      type: 'region',
      position: r.position,
      data: {},
      selectable: false,
    })),
    ...app.sources.map<Node>((s) => ({ id: s.id, type: 'source', position: s.position, data: {} })),
    ...app.blocks
      .filter((b) => !b.reserved)
      .map<Node>((b) => ({ id: b.id, type: 'block', position: b.position, data: {} })),
    ...app.quoteCards.map<Node>((q) => ({ id: q.id, type: 'quote', position: q.position, data: {} })),
    ...app.voiceNotes.flatMap<Node>((v) =>
      v.position ? [{ id: v.id, type: 'voice', position: v.position, data: {} }] : [],
    ),
  ]
}

function CanvasInner() {
  const app = useApp()
  const { screenToFlowPosition, setCenter } = useReactFlow()
  const { mapMode, zoom } = useMapMode()
  const hasContent = app.sources.length > 0 || app.blocks.length > 0
  const hasVoice = app.voiceNotes.some((v) => v.position)

  const [nodes, setNodes, onNodesChange] = useNodesState(buildNodes(getState()))

  // "Show on canvas" / Review "show": pan-zoom to the requested object.
  useEffect(() => {
    const id = app.ui.focusObjectId
    if (!id) return
    const s = getState()
    const obj =
      s.sources.find((o) => o.id === id) ??
      s.blocks.find((o) => o.id === id) ??
      s.quoteCards.find((o) => o.id === id) ??
      s.voiceNotes.find((o) => o.id === id)
    if (obj?.position) {
      const w = 'width' in obj && typeof obj.width === 'number' ? obj.width : 200
      setCenter(obj.position.x + w / 2, obj.position.y + 60, { zoom: 1, duration: 500 })
    }
    setUI({ focusObjectId: null })
  }, [app.ui.focusObjectId, setCenter])

  // Rebuild RF nodes when entities appear/disappear; keep live selection.
  useEffect(() => {
    setNodes((prev) => {
      const selected = new Set(prev.filter((n) => n.selected).map((n) => n.id))
      return buildNodes(app).map((n) => (selected.has(n.id) ? { ...n, selected: true } : n))
    })
  }, [app.sources, app.blocks, app.quoteCards, app.voiceNotes, app.regions, setNodes])

  const onNodeDragStop = useCallback((_e: unknown, node: Node) => {
    const patch = (arr: Array<{ id: string; position: { x: number; y: number } }>) =>
      arr.map((it) => (it.id === node.id ? { ...it, position: node.position } : it))
    const s = getState()
    if (node.type === 'source') setState({ sources: patch(s.sources) as AppState['sources'] })
    else if (node.type === 'block') setState({ blocks: patch(s.blocks) as AppState['blocks'] })
    else if (node.type === 'quote') setState({ quoteCards: patch(s.quoteCards) as AppState['quoteCards'] })
    else if (node.type === 'voice')
      setState({ voiceNotes: s.voiceNotes.map((v) => (v.id === node.id ? { ...v, position: node.position } : v)) })
    else if (node.type === 'region') setState({ regions: patch(s.regions) as AppState['regions'] })
  }, [])

  const onSelectionChange = useCallback(({ nodes: sel }: { nodes: Node[] }) => {
    const first = sel[0]
    if (!first) {
      if (getState().ui.selection?.kind !== 'stitch') setUI({ selection: null })
      return
    }
    const kind = first.type === 'source' ? 'source' : first.type === 'block' ? 'block' : first.type === 'voice' ? 'voice' : 'quote'
    setUI({ selection: { kind, id: first.id } })
  }, [])

  const addBlock = useCallback(() => {
    const center = screenToFlowPosition({ x: window.innerWidth / 2, y: window.innerHeight / 2 })
    const id = newId('blk')
    const s = getState()
    setState({
      blocks: [
        ...s.blocks,
        {
          id,
          kicker: 'Untitled block',
          sentences: [{ id: newId('sent'), text: '' }],
          position:freeSpot(s,{x:center.x-160,y:center.y-60},320,190),
          width: 320,
          spineIndex: 1+Math.max(-1,...s.blocks.map(b=>b.spineIndex??-1)),
        },
      ],
    })
    setUI({ editingBlockId: id })
  }, [screenToFlowPosition])

  const nodesMemo = useMemo(() => nodes, [nodes])

  // Esc clears selection and the active tool.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (getState().ui.overlay || getState().ui.onboardingStep===1) return
      if (e.key === 'Escape') {
        if (getState().ui.panel) {
          setUI({ panel: null })
          return
        }
        setUI({ selection: null, activeTool: null })
        setNodes((ns) => ns.map((n) => (n.selected ? { ...n, selected: false } : n)))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [setNodes])

  return (
    <div
      data-theme={app.ui.dark ? 'dark' : undefined}
      style={{ position: 'relative', width: '100%', height: '100%', background: 'var(--field)' }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes('Files')) e.preventDefault()
      }}
      onDrop={(e) => {
        const f = e.dataTransfer.files[0]
        if (f && (f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'))) {
          e.preventDefault()
          void beginImport(f, screenToFlowPosition({ x: e.clientX, y: e.clientY }))
        }
      }}
    >
      <ReactFlow
        nodes={nodesMemo}
        edges={[]}
        nodeTypes={nodeTypes}
        deleteKeyCode={null}
        onNodesChange={onNodesChange}
        onNodeDragStop={onNodeDragStop}
        onSelectionChange={onSelectionChange}
        proOptions={{ hideAttribution: true }}
        minZoom={0.14}
        maxZoom={2.5}
        defaultViewport={app.thesis.viewport}
        nodesConnectable={false}
        nodesDraggable={app.ui.activeTool !== 'thread'}
        snapToGrid={!!app.thesis.canvasSnap}
        snapGrid={[24, 24]}
        onPaneClick={clearStitchSelection}
        onMoveEnd={(_e, vp) => {
          const s = getState()
          setState({ thesis: { ...s.thesis, viewport: vp } })
          setUI({ zoom: vp.zoom })
        }}
        style={{ background: 'var(--field)' }}
      >
        {app.thesis.canvasGrid !== false && (
          <Background
            variant={BackgroundVariant.Dots}
            gap={mapMode ? 48 / zoom : 24}
            size={mapMode ? 1 / zoom : 1}
            color={
              app.ui.dark
                ? mapMode
                  ? 'rgba(232,225,212,.035)'
                  : 'rgba(232,225,212,.045)'
                : mapMode
                  ? 'rgba(42,37,30,.035)'
                  : 'rgba(42,37,30,.05)'
            }
          />
        )}
        <MapLayer />
        <ThreadLayer />
        <DragCiteLayer />
        <OnboardingCoach />
        {app.ui.editingBlockId && <BlockEditor />}
        {app.ui.importDraft?.dropPosition && (
          <ViewportPortal>
            <div
              style={{
                position: 'absolute',
                left: app.ui.importDraft.dropPosition.x - 100,
                top: app.ui.importDraft.dropPosition.y - 48,
                width: 200,
                height: 96,
                border: '1.5px dashed rgba(var(--accent-rgb),.5)',
                borderRadius: 8,
                background: 'rgba(var(--accent-rgb),.04)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 5,
              }}
            >
              <span style={{ font: '400 11px var(--font-sans)', color: 'var(--accent)' }}>will land here</span>
            </div>
          </ViewportPortal>
        )}
      </ReactFlow>

      {mapMode && (
        <div
          className="q-fade-in"
          style={{
            position: 'absolute',
            top: 64,
            left: '50%',
            transform: 'translateX(-50%)',
            background: 'var(--paper)',
            border: '1px solid var(--border)',
            borderRadius: 99,
            padding: '6px 16px',
            font: '400 11.5px var(--font-sans)',
            color: 'var(--ink-secondary)',
            boxShadow: '0 2px 8px rgba(42,37,30,.08)',
            zIndex: 20,
            pointerEvents: 'none',
          }}
        >
          Double-click a region to dive back in.
        </div>
      )}

      <TopBar
        title={app.thesis.title || 'Untitled thesis'}
        titlePlaceholder={!app.thesis.title}
        onTitleChange={(title) => setState((s) => ({ thesis: { ...s.thesis, title } }))}
        right={
          <>
            <button className="plan-open" onClick={showPlan} title={app.thesis.nextStep||'Continue reading and writing'}><svg aria-hidden="true" width="14" height="17" viewBox="0 0 14 17"><path d="M2 1h10v14l-5-3.6L2 15Z" fill={app.thesis.nextStep?'currentColor':'none'} stroke="currentColor" strokeWidth="1.5"/></svg>Continue</button>
            <TopBarText onClick={()=>setUI({overlay:'desk'})}>Manuscript{app.stitches.some(x=>x.reviewText)?' •':''}</TopBarText>
            <TopBarText onClick={()=>setUI({overlay:'vault'})}>Backups</TopBarText>
            <TopBarText onClick={() => setUI({ view: 'library' })}>Library</TopBarText>
            <button className="tk-link focus-toggle" onClick={()=>setUI({focusMode:!app.ui.focusMode})}>{app.ui.focusMode?'Show threads':'Focus'}</button><ThemeToggle />
            <button
              onClick={() => setUI({ overlay: 'help' })}
              aria-label="Help"
              title="Help (⌘/)"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'none',
                border: 'none',
                padding: 2,
                font: '500 12.5px var(--font-serif)',
                color: 'var(--ink-secondary)',
                width: 18,
              }}
            >
              ?
            </button>
            <button
              onClick={() => setUI({ overlay: 'settings' })}
              aria-label="Settings"
              title="Settings (⌘,)"
              style={{ display: 'flex', background: 'none', border: 'none', padding: 2, color: 'var(--ink-secondary)' }}
            >
              <svg width={14} height={14} viewBox="0 0 16 16">
                <circle cx={8} cy={8} r={2.4} stroke="currentColor" strokeWidth={1.3} fill="none" />
                <path
                  d="M8 1.8v2M8 12.2v2M1.8 8h2M12.2 8h2M3.6 3.6l1.4 1.4M11 11l1.4 1.4M12.4 3.6 11 5M5 11l-1.4 1.4"
                  stroke="currentColor"
                  strokeWidth={1.2}
                  strokeLinecap="round"
                />
              </svg>
            </button>
            <SavedIndicator />
          </>
        }
      />

      {!hasContent && !hasVoice && app.ui.onboardingStep === null && (
        <EmptyState onWriteBlock={addBlock} onImport={() => setUI({ overlay: 'import' })} />
      )}


      <OnboardingPayoff />

      <Toolbar
        hasContent={hasContent}
        activeTool={app.ui.activeTool}
        reviewOpen={app.ui.panel === 'review'}
        onAddBlock={addBlock}
        onImport={() => setUI({ overlay: 'import' })}
        onVoice={() => setUI({ overlay: 'voice' })}
        onThread={() => setUI((u) => ({ activeTool: u.activeTool === 'thread' ? null : 'thread' }))}
        onReview={() => {
          const u = getState().ui
          if (u.panel === 'review') {
            setUI({ panel: null })
          } else {
            // user-invoked, on a scope: the selected block, or the whole canvas
            const scope =
              u.selection?.kind === 'block'
                ? ({ kind: 'block', blockId: u.selection.id } as const)
                : ({ kind: 'all' } as const)
            void runReview(scope)
          }
        }}
      />

      {app.ui.panel !== 'spine' && (
        <SpineTab onClick={() => setUI((u) => ({ panel: u.panel === 'spine' ? null : 'spine' }))} />
      )}
      {app.ui.panel === 'spine' && <SpinePanel />}
      {app.ui.panel === 'review' && <ReviewPanel />}
      <ZoomControl />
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
