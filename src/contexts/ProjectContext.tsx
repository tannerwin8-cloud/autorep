"use client"

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { getProjectsAction } from '@/app/actions/settingsActions'

interface Project {
  id: string
  name: string
  parent_id?: string | null
}

interface ProjectContextType {
  currentProjectId: string
  isGroupView: boolean
  setCurrentProjectId: (id: string) => void
  projects: Project[]
  activeProjectIds: string[]
  loading: boolean
}

const ProjectContext = createContext<ProjectContextType | undefined>(undefined)

export const ProjectProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentProjectIdInternal, setCurrentProjectIdInternal] = useState<string>('all')
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)

  // Initialize from localStorage and fetch projects
  useEffect(() => {
    const saved = localStorage.getItem('vincons_current_project')
    if (saved) {
      setCurrentProjectIdInternal(saved)
    }

    const fetchProjects = async () => {
      try {
        const result = await getProjectsAction()
        if (result.success && result.data) {
          setProjects(result.data.map(p => ({ 
              id: String(p.id), 
              name: p.name, 
              parent_id: (p as any).parent_id ? String((p as any).parent_id) : null 
          })))
        }
      } catch (err) {
        console.error("Error fetching projects in context:", err)
      } finally {
        setLoading(false)
      }
    }

    fetchProjects()
  }, [])

  const setCurrentProjectId = (id: string) => {
    setCurrentProjectIdInternal(id)
    localStorage.setItem('vincons_current_project', id)
    // Also dispatch original event for legacy components
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('project-changed', { detail: id }))
    }
  }

  const isGroupView = currentProjectIdInternal.endsWith('-group');
  const cleanCurrentProjectId = isGroupView 
    ? currentProjectIdInternal.replace('-group', '') 
    : currentProjectIdInternal;

  const activeProjectIds = React.useMemo(() => {
    if (currentProjectIdInternal === 'all') return []
    
    if (isGroupView) {
        const rootId = currentProjectIdInternal.replace('-group', '');
        const branches = projects.filter(p => p.parent_id === rootId).map(p => p.id);
        return [rootId, ...branches];
    }

    return [currentProjectIdInternal]
  }, [currentProjectIdInternal, isGroupView, projects])

  return (
    <ProjectContext.Provider value={{ 
        currentProjectId: cleanCurrentProjectId, 
        isGroupView,
        setCurrentProjectId, 
        projects, 
        activeProjectIds, 
        loading 
    }}>
      {children}
    </ProjectContext.Provider>
  )
}

export const useProjectContext = () => {
  const context = useContext(ProjectContext)
  if (context === undefined) {
    throw new Error('useProjectContext must be used within a ProjectProvider')
  }
  return context
}
