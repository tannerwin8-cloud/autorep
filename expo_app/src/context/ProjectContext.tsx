// src/context/ProjectContext.tsx
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { getCurrentProject, saveCurrentProject } from '../lib/api';

export interface Project {
  id: string;
  name: string;
}

interface ProjectContextType {
  currentProject: Project | null; // null đại diện cho "Tất cả dự án"
  setCurrentProject: (project: Project | null) => Promise<void>;
}

const ProjectContext = createContext<ProjectContextType | undefined>(undefined);

export function ProjectProvider({ children }: { children: ReactNode }) {
  const [currentProject, setCurrentProjectState] = useState<Project | null>(null);

  useEffect(() => {
    getCurrentProject().then((proj) => {
      if (proj) setCurrentProjectState(proj);
    });
  }, []);

  const setCurrentProject = async (project: Project | null) => {
    if (project) {
      await saveCurrentProject(project);
    } else {
      await saveCurrentProject(null);
    }
    setCurrentProjectState(project);
    // Dispatch custom event for update tracking if needed
  };

  return (
    <ProjectContext.Provider value={{ currentProject, setCurrentProject }}>
      {children}
    </ProjectContext.Provider>
  );
}

export function useProject() {
  const ctx = useContext(ProjectContext);
  if (!ctx) throw new Error('useProject must be used within ProjectProvider');
  return ctx;
}
