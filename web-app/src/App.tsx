import { useCallback, useState } from 'react'
import { Arena } from './components/arena/Arena'
import { ChatPanel } from './components/chat/ChatPanel'
import { Header } from './components/layout/Header'
import { Pokedex } from './components/pokedex/Pokedex'
import { BattleIdeas } from './components/suggestions/BattleIdeas'
import { TeamTray } from './components/team/TeamTray'
import { useChat } from './hooks/useChat'
import { useTeams, type TeamsState } from './hooks/useTeams'

export default function App() {
  const { teams, selection, full, toggle, remove, clear, set, canFight } = useTeams()
  const [arenaOpen, setArenaOpen] = useState(false)
  const closeArena = useCallback(() => setArenaOpen(false), [])

  // The conversation lives here, so it survives closing and reopening the panel
  const chat = useChat()
  const { send } = chat
  const [chatOpen, setChatOpen] = useState(false)
  const closeChat = useCallback(() => setChatOpen(false), [])
  const openChat = useCallback(() => setChatOpen(true), [])

  // From a battle idea: load the teams and go straight to the arena
  const fightIdea = useCallback((idea: TeamsState) => {
    set(idea)
    setArenaOpen(true)
  }, [set])

  const askGameMaster = useCallback((question: string) => {
    setChatOpen(true)
    send(question)
  }, [send])

  return (
    <div className="min-h-screen pb-48 sm:pb-36">
      <Header onOpenChat={openChat} />
      <main className="mx-auto max-w-7xl px-4 sm:px-6">
        <BattleIdeas onFight={fightIdea} onAsk={askGameMaster} />
        <Pokedex selection={selection} full={full} onToggle={toggle} shortcutEnabled={!arenaOpen && !chatOpen} />
      </main>
      <footer className="mx-auto mt-12 max-w-7xl px-4 text-center text-xs text-slate-400 sm:px-6">
        Data from <a className="underline hover:text-slate-600" href="https://pokeapi.co">PokeAPI</a>. Pokémon and Pokémon names are trademarks of their respective owners.
      </footer>

      <TeamTray teams={teams} canFight={canFight} onRemove={remove} onClear={clear} onFight={() => setArenaOpen(true)} />
      {arenaOpen && <Arena teams={teams} onClose={closeArena} />}
      {chatOpen && (
        <ChatPanel
          messages={chat.messages}
          status={chat.status}
          onSend={chat.send}
          onStop={chat.stop}
          onReset={chat.reset}
          onClose={closeChat}
        />
      )}
    </div>
  )
}
