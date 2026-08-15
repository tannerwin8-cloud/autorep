"use client"

import { useState, useCallback, useRef, useEffect } from "react"
import { X, Link2, Plus, Loader2, Globe, CheckCircle2, AlertCircle, Tag, FolderOpen } from "lucide-react"

interface BookmarkMeta {
  title: string
  description: string
  og_image: string | null
  favicon_url: string | null
  domain: string
}

interface AddBookmarkModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: (bookmark: any) => void
  categories: string[]
  popularTags: string[]
  createdByName?: string
}

const DEFAULT_CATEGORIES = [
  "Chung", "Tài liệu kỹ thuật", "Công cụ làm việc", "Tin tức",
  "Video / Media", "Mua sắm", "Giải trí", "Tham khảo",
]

export function AddBookmarkModal({
  isOpen,
  onClose,
  onSuccess,
  categories,
  popularTags,
  createdByName,
}: AddBookmarkModalProps) {
  const [url, setUrl] = useState("")
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [category, setCategory] = useState("Chung")
  const [tagInput, setTagInput] = useState("")
  const [tags, setTags] = useState<string[]>([])
  const [meta, setMeta] = useState<BookmarkMeta | null>(null)
  const [fetchingMeta, setFetchingMeta] = useState(false)
  const [metaError, setMetaError] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const urlRef = useRef<HTMLInputElement>(null)

  const allCategories = [...new Set([...DEFAULT_CATEGORIES, ...categories])].filter(Boolean)

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => urlRef.current?.focus(), 100)
    } else {
      // Reset state
      setUrl("")
      setTitle("")
      setDescription("")
      setCategory("Chung")
      setTagInput("")
      setTags([])
      setMeta(null)
      setMetaError("")
      setError("")
    }
  }, [isOpen])

  const fetchMeta = useCallback(async (inputUrl: string) => {
    if (!inputUrl) return
    try {
      new URL(inputUrl)
    } catch {
      setMetaError("URL không hợp lệ")
      return
    }

    setFetchingMeta(true)
    setMetaError("")
    setMeta(null)

    try {
      const res = await fetch(`/api/web-library/save?url=${encodeURIComponent(inputUrl)}`)
      const data = await res.json()
      if (data.success && data.meta) {
        setMeta(data.meta)
        if (!title) setTitle(data.meta.title || "")
        if (!description) setDescription(data.meta.description || "")
      } else {
        setMetaError("Không thể tải thông tin trang")
      }
    } catch {
      setMetaError("Lỗi kết nối khi tải metadata")
    } finally {
      setFetchingMeta(false)
    }
  }, [title, description])

  const handleUrlBlur = () => {
    if (url && url.startsWith("http")) {
      fetchMeta(url)
    }
  }

  const handleUrlPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData("text")
    if (pasted && pasted.startsWith("http")) {
      setTimeout(() => fetchMeta(pasted), 100)
    }
  }

  const addTag = (tag: string) => {
    const clean = tag.trim().toLowerCase().replace(/\s+/g, "-")
    if (clean && !tags.includes(clean) && tags.length < 10) {
      setTags([...tags, clean])
    }
    setTagInput("")
  }

  const removeTag = (tag: string) => {
    setTags(tags.filter((t) => t !== tag))
  }

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if ((e.key === "Enter" || e.key === ",") && tagInput.trim()) {
      e.preventDefault()
      addTag(tagInput)
    }
    if (e.key === "Backspace" && !tagInput && tags.length > 0) {
      setTags(tags.slice(0, -1))
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!url) { setError("Vui lòng nhập URL"); return }
    if (!title.trim()) { setError("Vui lòng nhập tiêu đề"); return }

    setSaving(true)
    setError("")

    try {
      const res = await fetch("/api/web-library/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url,
          title: title.trim(),
          description: description.trim() || null,
          tags,
          category,
          created_by_name: createdByName || "Vincons User",
        }),
      })

      const data = await res.json()

      if (data.error) {
        setError(data.error === "URL này đã được lưu rồi"
          ? "⚠️ URL này đã được lưu trong thư viện rồi!"
          : data.error)
        return
      }

      if (data.success) {
        onSuccess(data.bookmark)
        onClose()
      }
    } catch (err) {
      setError("Lỗi kết nối. Vui lòng thử lại.")
    } finally {
      setSaving(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-blue-100 rounded-lg">
              <Link2 className="w-4 h-4 text-blue-600" />
            </div>
            <h2 className="font-bold text-slate-800 text-base">Lưu trang web mới</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* URL Input */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              URL trang web <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                ref={urlRef}
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onBlur={handleUrlBlur}
                onPaste={handleUrlPaste}
                placeholder="https://example.com"
                className="w-full pl-9 pr-10 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
              {fetchingMeta && (
                <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-blue-500 animate-spin" />
              )}
              {meta && !fetchingMeta && (
                <CheckCircle2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-green-500" />
              )}
            </div>
            {metaError && (
              <p className="text-xs text-amber-600 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> {metaError}
              </p>
            )}
          </div>

          {/* Meta Preview */}
          {meta && (
            <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
              {meta.favicon_url && (
                <img src={meta.favicon_url} alt="" className="w-8 h-8 rounded object-contain flex-shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-700 line-clamp-1">{meta.title}</p>
                {meta.description && (
                  <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{meta.description}</p>
                )}
                <p className="text-[10px] text-blue-500 mt-1">{meta.domain}</p>
              </div>
            </div>
          )}

          {/* Title */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Tiêu đề <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Tên trang web"
              maxLength={200}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Mô tả</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ghi chú về trang web này..."
              rows={2}
              maxLength={500}
              className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all resize-none"
            />
          </div>

          {/* Category + Tags row */}
          <div className="grid grid-cols-2 gap-3">
            {/* Category */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                <span className="flex items-center gap-1"><FolderOpen className="w-3 h-3" /> Danh mục</span>
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-white"
              >
                {allCategories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {/* Tags input */}
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                <span className="flex items-center gap-1"><Tag className="w-3 h-3" /> Tags</span>
              </label>
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleTagKeyDown}
                placeholder="Nhập tag, Enter để thêm"
                className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
            </div>
          </div>

          {/* Current tags */}
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-600 rounded-full text-xs font-medium"
                >
                  #{tag}
                  <button
                    type="button"
                    onClick={() => removeTag(tag)}
                    className="hover:text-red-500 transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Popular tags suggestions */}
          {popularTags.length > 0 && tags.length < 5 && (
            <div>
              <p className="text-[10px] text-slate-400 mb-1.5">Tags phổ biến:</p>
              <div className="flex flex-wrap gap-1">
                {popularTags.slice(0, 8).filter(t => !tags.includes(t)).map((t) => (
                  <button
                    type="button"
                    key={t}
                    onClick={() => addTag(t)}
                    className="px-2 py-0.5 border border-slate-200 text-slate-500 rounded-full text-[10px] hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 transition-colors"
                  >
                    +{t}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-100 rounded-xl">
              <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0" />
              <p className="text-xs text-red-600">{error}</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 border border-slate-200 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors"
            >
              Huỷ
            </button>
            <button
              type="submit"
              disabled={saving || !url || !title}
              className="flex-1 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {saving ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Đang lưu...</>
              ) : (
                <><Plus className="w-4 h-4" /> Lưu bookmark</>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
