"use client";

/**
 * useGlobalFilter.ts
 * ==================
 * Hook trung tâm quản lý bộ lọc toàn cục (project_id, project_name, company/entity).
 *
 * Cách sử dụng:
 *   const { projectId, projectName, entity, setProject, setEntity } = useGlobalFilter();
 *
 * Hook này:
 *  - Tự động đọc state từ localStorage khi mount.
 *  - Broadcast sự kiện 'vincons:filter-changed' để mọi component đều cập nhật theo.
 *  - Không cần Context Provider — dùng được trực tiếp trong mọi component.
 */

import { useState, useEffect, useCallback } from "react";

export const FILTER_EVENT = "vincons:filter-changed";
export const ENTITY_CODES = ["VINCONS", "VINALPHA"] as const;
export type EntityCode = typeof ENTITY_CODES[number];

export interface GlobalFilterState {
  projectId: number | null;
  projectName: string;
  entity: EntityCode | "";
}

const STORAGE_KEY = "vincons_global_filter";

function readStorage(): GlobalFilterState {
  if (typeof window === "undefined") {
    return { projectId: null, projectName: "all", entity: "" };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as GlobalFilterState;
  } catch {}
  return { projectId: null, projectName: "all", entity: "" };
}

function writeStorage(state: GlobalFilterState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    window.dispatchEvent(new CustomEvent(FILTER_EVENT, { detail: state }));
  } catch {}
}

export function useGlobalFilter() {
  const [filter, setFilter] = useState<GlobalFilterState>(readStorage);

  // Đồng bộ khi tab khác thay đổi
  useEffect(() => {
    const handler = (e: Event) => {
      const customEvent = e as CustomEvent<GlobalFilterState>;
      setFilter(customEvent.detail);
    };
    window.addEventListener(FILTER_EVENT, handler);
    return () => window.removeEventListener(FILTER_EVENT, handler);
  }, []);

  const setProject = useCallback(
    (projectId: number | null, projectName: string) => {
      setFilter((prev) => {
        const next = { ...prev, projectId, projectName };
        writeStorage(next);
        return next;
      });
    },
    []
  );

  const setEntity = useCallback((entity: EntityCode | "") => {
    setFilter((prev) => {
      const next = { ...prev, entity };
      writeStorage(next);
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    const next: GlobalFilterState = { projectId: null, projectName: "all", entity: "" };
    setFilter(next);
    writeStorage(next);
  }, []);

  return {
    projectId: filter.projectId,
    projectName: filter.projectName,
    entity: filter.entity,
    setProject,
    setEntity,
    reset,
    filter,
  };
}
