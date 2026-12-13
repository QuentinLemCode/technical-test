import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './client'

/**
 * All Pokémon stored so far. While the backend import is running, the query refreshes
 * every second, so the grid fills up live; it stops polling once the import is over.
 */
export function usePokemons() {
  return useQuery({
    queryKey: ['pokemons'],
    queryFn: api.listPokemons,
    refetchInterval: (query) => {
      const status = query.state.data?.import
      const importing = status && (status.state === 'running' || (status.state === 'idle' && status.loaded < status.total))
      return importing ? 1000 : false
    },
  })
}

export function useRestartImport() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: api.restartImport,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['pokemons'] }),
  })
}

export function useHealth() {
  return useQuery({ queryKey: ['health'], queryFn: api.health, staleTime: 60_000 })
}

/**
 * Battle ideas written by the Virtual game master. The backend caches them,
 * `useNewSuggestions` asks for fresh ones and replaces the cached query data.
 */
export function useBattleSuggestions() {
  return useQuery({ queryKey: ['suggestions'], queryFn: () => api.battleSuggestions(), staleTime: Infinity, retry: false })
}

export function useNewSuggestions() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api.battleSuggestions(true),
    onSuccess: (data) => queryClient.setQueryData(['suggestions'], data),
  })
}
