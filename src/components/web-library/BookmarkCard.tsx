"use client"

import { useState, useCallback } from "react"
import { ExternalLink, Copy, Trash2, Tag, Globe, Calendar, User, MoreVertical, Pencil } from "lucide-react"
import { format } from "date-fns"
import { vi } from "date-fns/locale"

export interface Bookmark {
  id: string
  url: string
  title: string
  description: string | null
  tags: string[]
  category: string
  favicon_url: string | null
  og_image: string | null
  domain: string | null
  created_by_name: string | null
  created_at: string
}

interface BookmarkCardProps {
  bookmark: Bookmark
  onDelete: (id: string) => void
  onTagClick: (tag: string) => void
  view?: "grid" | "list"
}

export function BookmarkCard({ bookmark, onDelete, onTagClick, view = "grid" }: BookmarkCardProps) {
  const [showMenu, setShowMenu] = useState(false)
  const [imageError, setImageError] = useState(false)
  const [copied, setCopied] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const handleCopy = useCallback(async () => {
    await navigator.clipboard.writeText(bookmark.url)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }, [bookmark.url])

  const handleDelete = useCallback(async () => {
    if (!confirm(`Xoá bookmark "${bookmark.title}"?`)) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/web-library/${bookmark.id}`, { method: "DELETE" })
      if (res.ok) {
        onDelete(bookmark.id)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setDeleting(false)
    }
  }, [bookmark.id, bookmark.title, onDelete])

  const formattedDate = bookmark.created_at
    ? format(new Date(bookmark.created_at), "dd MMM yyyy", { locale: vi })
    : ""

  if (view === "list") {
    return (
      <div className="group flex items-start gap-4 bg-white rounded-xl border border-slate-100 p-4 hover:border-blue-200 hover:shadow-md transition-all duration-200">
        {/* Favicon */}
        <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-slate-50 border border-slate-100 flex items-center justify-center overflow-hidden">
          {bookmark.favicon_url ? (
            <img
              src={bookmark.favicon_url}
              alt=""
              className="w-6 h-6 object-contain"
              onError={() => {}}
            />
          ) : (
            <Globe className="w-5 h-5 text-slate-400" />
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <a
                href={bookmark.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-slate-800 hover:text-blue-600 transition-colors line-clamp-1 text-sm"
              >
                {bookmark.title}
              </a>
              <p className="text-xs text-slate-400 mt-0.5 truncate">{bookmark.domain}</p>
            </div>
            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
              <button
                onClick={handleCopy}
                className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-blue-500 transition-colors"
                title="Copy URL"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <a
                href={bookmark.url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-blue-500 transition-colors"
                title="Mở trang"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="p-1.5 hover:bg-red-50 rounded-lg text-slate-400 hover:text-red-500 transition-colors"
                title="Xoá"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {bookmark.description && (
            <p className="text-xs text-slate-500 mt-1 line-clamp-1">{bookmark.description}</p>
          )}

          <div className="flex items-center gap-3 mt-2">
            {bookmark.tags?.length > 0 && (
              <div className="flex items-center gap-1 flex-wrap">
                {bookmark.tags.slice(0, 3).map((tag) => (
                  <button
                    key={tag}
                    onClick={() => onTagClick(tag)}
                    className="px-2 py-0.5 bg-blue-50 text-blue-600 text-[10px] font-medium rounded-full hover:bg-blue-100 transition-colors"
                  >
                    #{tag}
                  </button>
                ))}
                {bookmark.tags.length > 3 && (
                  <span className="text-[10px] text-slate-400">+{bookmark.tags.length - 3}</span>
                )}
              </div>
            )}
            <span className="text-[10px] text-slate-400 ml-auto">{formattedDate}</span>
          </div>
        </div>
      </div>
    )
  }

  // Grid view
  return (
    <div className="group relative bg-white rounded-2xl border border-slate-100 overflow-hidden hover:border-blue-200 hover:shadow-xl transition-all duration-300 flex flex-col">
      {/* OG Image / Gradient Header */}
      <div className="relative h-36 overflow-hidden bg-gradient-to-br from-slate-100 to-slate-200 flex-shrink-0">
        {bookmark.og_image && !imageError ? (
          <img
            src={bookmark.og_image}
            alt={bookmark.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            onError={() => setImageError(true)}
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center"
            style={{
              background: `linear-gradient(135deg, ${getDomainColor(bookmark.domain || '')}22, ${getDomainColor(bookmark.domain || '')}44)`,
            }}
          >
            <span className="text-5xl font-black text-white/60 select-none">
              {bookmark.domain?.slice(0, 2).toUpperCase() || "WB"}
            </span>
          </div>
        )}

        {/* Overlay actions */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
        <div className="absolute bottom-2 right-2 flex gap-1.5 opacity-0 group-hover:opacity-100 transition-all translate-y-2 group-hover:translate-y-0">
          <button
            onClick={handleCopy}
            className="p-1.5 bg-white/90 backdrop-blur rounded-lg text-slate-700 hover:bg-white hover:text-blue-600 transition-colors shadow-sm"
            title={copied ? "Đã copy!" : "Copy URL"}
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <a
            href={bookmark.url}
            target="_blank"
            rel="noopener noreferrer"
            className="p-1.5 bg-white/90 backdrop-blur rounded-lg text-slate-700 hover:bg-white hover:text-blue-600 transition-colors shadow-sm"
            title="Mở trang"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="p-1.5 bg-white/90 backdrop-blur rounded-lg text-slate-700 hover:bg-red-50 hover:text-red-500 transition-colors shadow-sm"
            title="Xoá bookmark"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Category badge */}
        {bookmark.category && bookmark.category !== "Chung" && (
          <div className="absolute top-2 left-2">
            <span className="px-2 py-0.5 bg-black/40 backdrop-blur text-white text-[10px] font-semibold rounded-full">
              {bookmark.category}
            </span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-4 flex flex-col gap-2 flex-1">
        {/* Domain row */}
        <div className="flex items-center gap-2">
          {bookmark.favicon_url ? (
            <img src={bookmark.favicon_url} alt="" className="w-4 h-4 object-contain flex-shrink-0" onError={() => {}} />
          ) : (
            <Globe className="w-4 h-4 text-slate-400 flex-shrink-0" />
          )}
          <span className="text-[11px] text-slate-400 truncate">{bookmark.domain}</span>
        </div>

        {/* Title */}
        <h3 className="font-semibold text-slate-800 text-sm line-clamp-2 leading-snug">
          {bookmark.title}
        </h3>

        {/* Description */}
        {bookmark.description && (
          <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">{bookmark.description}</p>
        )}

        {/* Tags */}
        {bookmark.tags?.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-auto pt-1">
            {bookmark.tags.slice(0, 4).map((tag) => (
              <button
                key={tag}
                onClick={() => onTagClick(tag)}
                className="px-2 py-0.5 bg-blue-50 text-blue-600 text-[10px] font-medium rounded-full hover:bg-blue-100 transition-colors"
              >
                #{tag}
              </button>
            ))}
            {bookmark.tags.length > 4 && (
              <span className="px-2 py-0.5 bg-slate-50 text-slate-400 text-[10px] rounded-full">
                +{bookmark.tags.length - 4}
              </span>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between mt-1 pt-2 border-t border-slate-50">
          <div className="flex items-center gap-1 text-[10px] text-slate-400">
            <User className="w-3 h-3" />
            <span>{bookmark.created_by_name || "Vincons"}</span>
          </div>
          <span className="text-[10px] text-slate-400">{formattedDate}</span>
        </div>
      </div>
    </div>
  )
}

// Màu sắc theo domain để tạo gradient đẹp
function getDomainColor(domain: string): string {
  const colors = [
    "#3b82f6", "#8b5cf6", "#ec4899", "#f59e0b",
    "#10b981", "#6366f1", "#ef4444", "#14b8a6",
    "#f97316", "#84cc16",
  ]
  let hash = 0
  for (let i = 0; i < domain.length; i++) {
    hash = domain.charCodeAt(i) + ((hash << 5) - hash)
  }
  return colors[Math.abs(hash) % colors.length]
}
