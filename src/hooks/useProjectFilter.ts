"use client";

import { useState, useEffect } from 'react';

export function useProjectFilter() {
    const [selectedProject, setSelectedProject] = useState<string>('all');

    useEffect(() => {
        // Load from local storage on mount
        const saved = localStorage.getItem('vincons_current_project');
        if (saved) setSelectedProject(saved);

        // Listen for global project change events
        const handleProjectChange = (e: any) => {
            const newProject = e.detail;
            setSelectedProject(newProject);
            localStorage.setItem('vincons_current_project', newProject);
        };

        window.addEventListener('project-changed', handleProjectChange);
        return () => window.removeEventListener('project-changed', handleProjectChange);
    }, []);

    const updateProject = (projectName: string) => {
        setSelectedProject(projectName);
        localStorage.setItem('vincons_current_project', projectName);
        window.dispatchEvent(new CustomEvent('project-changed', { detail: projectName }));
    };

    return {
        selectedProject,
        setSelectedProject: updateProject
    };
}
