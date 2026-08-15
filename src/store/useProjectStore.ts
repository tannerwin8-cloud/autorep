import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface ProjectState {
  selectedProject: string
  setSelectedProject: (project: string) => void
}

export const useProjectStore = create<ProjectState>()(
  persist(
    (set) => ({
      selectedProject: 'all',
      setSelectedProject: (project: string) => {
        set({ selectedProject: project })
        // Maintain compatibility with existing code that uses custom events
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('project-changed', { detail: project }))
          localStorage.setItem('vincons_current_project', project)
        }
      },
    }),
    {
      name: 'vincons-project-storage',
    }
  )
)
