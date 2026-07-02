import { TopBar, TopBarText } from './components/TopBar'

export default function App() {
  return (
    <div style={{ position: 'relative', height: '100%', background: 'var(--field)' }}>
      <TopBar title="Untitled thesis" titlePlaceholder right={<TopBarText>Library</TopBarText>} />
    </div>
  )
}
