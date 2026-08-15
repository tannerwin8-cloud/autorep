"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import {
  Search, Plus, Globe, LayoutGrid, List, X, Filter,
  BookMarked, Tag, FolderOpen, RefreshCw, Loader2, ChevronLeft, ChevronRight
} from "lucide-react"
import { BookmarkCard, Bookmark } from "@/components/web-library/BookmarkCard"
import { AddBookmarkModal } from "@/components/web-library/AddBookmarkModal"

interface FilterState {
  q: string
  category: string
  tag: string
}

const LIMIT = 20

export default function WebLibraryPage() {
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [view, setView] = useState<"grid" | "list">("grid")
  const [showModal, setShowModal] = useState(false)
  const [filters, setFilters] = useState<FilterState>({ q: "", category: "", tag: "" })
  const [searchInput, setSearchInput] = useState("")
  const [suggestions, setSuggestions] = useState<{
    categories: string[]
    tags: { tag: string; count: number }[]
    domains: { domain: string; count: number }[]
  }>({ categories: [], tags: [], domains: [] })
  const searchDebounceRef = useRef<NodeJS.Timeout>()

  // Fetch suggestions (categories, tags)
  const fetchSuggestions = useCallback(async () => {
    try {
      const res = await fetch("/api/web-library/search", { method: "POST" })
      const data = await res.json()
      if (data.success) setSuggestions(data)
    } catch {}
  }, [])

  // Fetch bookmarks
  const fetchBookmarks = useCallback(async (currentPage = 1, currentFilters = filters) => {
    setLoading(true)
    try {
      const isSearching = currentFilters.q || currentFilters.category || currentFilters.tag

      let url: string
      if (isSearching) {
        const params = new URLSearchParams({
          page: String(currentPage),
          limit: String(LIMIT),
        })
        if (currentFilters.q) params.set("q", currentFilters.q)
        if (currentFilters.category) params.set("category", currentFilters.category)
        if (currentFilters.tag) params.set("tag", currentFilters.tag)
        url = `/api/web-library/search?${params.toString()}`
      } else {
        const params = new URLSearchParams({
          page: String(currentPage),
          limit: String(LIMIT),
        })
        url = `/api/web-library/list?${params.toString()}`
      }

      const res = await fetch(url)
      const data = await res.json()

      if (data.success) {
        setBookmarks(data.bookmarks)
        setTotal(data.total)
        setTotalPages(data.totalPages || 1)
        setPage(currentPage)
      }
    } catch (err) {
      console.error("Fetch bookmarks error:", err)
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    fetchBookmarks(1, filters)
    fetchSuggestions()
  }, [])

  // Debounced search
  const handleSearchChange = (value: string) => {
    setSearchInput(value)
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current)
    searchDebounceRef.current = setTimeout(() => {
      const newFilters = { ...filters, q: value }
      setFilters(newFilters)
      fetchBookmarks(1, newFilters)
    }, 400)
  }

  const handleCategoryFilter = (category: string) => {
    const newFilters = { ...filters, category: filters.category === category ? "" : category }
    setFilters(newFilters)
    fetchBookmarks(1, newFilters)
  }

  const handleTagFilter = (tag: string) => {
    const newFilters = { ...filters, tag: filters.tag === tag ? "" : tag }
    setFilters(newFilters)
    fetchBookmarks(1, newFilters)
  }

  const clearFilters = () => {
    setSearchInput("")
    const newFilters = { q: "", category: "", tag: "" }
    setFilters(newFilters)
    fetchBookmarks(1, newFilters)
  }

  const handleDelete = (id: string) => {
    setBookmarks((prev) => prev.filter((b) => b.id !== id))
    setTotal((prev) => prev - 1)
    fetchSuggestions()
  }

  const handleBookmarkAdded = (bookmark: Bookmark) => {
    setBookmarks((prev) => [bookmark, ...prev])
    setTotal((prev) => prev + 1)
    fetchSuggestions()
  }

  const hasActiveFilters = filters.q || filters.category || filters.tag
  const popularTags = suggestions.tags.map((t) => t.tag)

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <BookMarked className="w-6 h-6 text-blue-600" />
            Thư viện Trang Web
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Lưu và tra cứu các trang web hữu ích của team —&nbsp;
            <span className="font-semibold text-blue-600">{total.toLocaleString()}</span> bookmark
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl font-semibold text-sm hover:bg-blue-700 transition-colors shadow-sm hover:shadow-md"
        >
          <Plus className="w-4 h-4" />
          Thêm trang web
        </button>
      </div>

      {/* Search + View toggle */}
      <div className="flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Tìm kiếm theo tiêu đề, mô tả, domain, tag..."
            className="w-full pl-10 pr-10 py-3 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent shadow-sm transition-all"
          />
          {searchInput && (
            <button
              onClick={() => handleSearchChange("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* View toggle */}
        <div className="flex items-center bg-white border border-slate-200 rounded-xl p-1 shadow-sm">
          <button
            onClick={() => setView("grid")}
            className={`p-2 rounded-lg transition-colors ${view === "grid" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-slate-600"}`}
            title="Dạng lưới"
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button
            onClick={() => setView("list")}
            className={`p-2 rounded-lg transition-colors ${view === "list" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-slate-600"}`}
            title="Dạng danh sách"
          >
            <List className="w-4 h-4" />
          </button>
        </div>

        <button
          onClick={() => fetchBookmarks(page, filters)}
          className="p-3 bg-white border border-slate-200 rounded-xl text-slate-500 hover:text-blue-600 hover:border-blue-200 transition-colors shadow-sm"
          title="Làm mới"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Filters */}
      <div className="space-y-2">
        {/* Category pills */}
        {suggestions.categories.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="flex items-center gap-1 text-xs font-semibold text-slate-500">
              <FolderOpen className="w-3.5 h-3.5" /> Danh mục:
            </span>
            {suggestions.categories.map((cat) => (
              <button
                key={cat}
                onClick={() => handleCategoryFilter(cat)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                  filters.category === cat
                    ? "bg-blue-600 text-white shadow-sm"
                    : "bg-white border border-slate-200 text-slate-600 hover:border-blue-300 hover:text-blue-600"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {/* Top tag pills */}
        {suggestions.tags.length > 0 && (
          <div className="flex items-center gap-2 flex-wrap">
            <span className="flex items-center gap-1 text-xs font-semibold text-slate-500">
              <Tag className="w-3.5 h-3.5" /> Tags phổ biến:
            </span>
            {suggestions.tags.slice(0, 12).map(({ tag, count }) => (
              <button
                key={tag}
                onClick={() => handleTagFilter(tag)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium transition-all ${
                  filters.tag === tag
                    ? "bg-purple-600 text-white shadow-sm"
                    : "bg-purple-50 text-purple-600 hover:bg-purple-100"
                }`}
              >
                #{tag}
                <span className={`ml-1 text-[10px] ${filters.tag === tag ? "text-purple-200" : "text-purple-400"}`}>
                  {count}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Active filters banner */}
        {hasActiveFilters && (
          <div className="flex items-center gap-2 py-2 px-3 bg-amber-50 border border-amber-100 rounded-xl text-xs text-amber-700">
            <Filter className="w-3.5 h-3.5" />
            <span>
              Đang lọc:{" "}
              {filters.q && <strong className="mx-0.5">"{filters.q}"</strong>}
              {filters.category && <span> · Danh mục: <strong>{filters.category}</strong></span>}
              {filters.tag && <span> · Tag: <strong>#{filters.tag}</strong></span>}
              {" · "}
              <span className="font-semibold">{total} kết quả</span>
            </span>
            <button
              onClick={clearFilters}
              className="ml-auto text-amber-600 hover:text-amber-800 font-semibold flex items-center gap-0.5"
            >
              <X className="w-3 h-3" /> Xoá lọc
            </button>
          </div>
        )}
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="flex flex-col items-center gap-3 text-slate-400">
            <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
            <p className="text-sm">Đang tải bookmark...</p>
          </div>
        </div>
      ) : bookmarks.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <div className="w-20 h-20 bg-blue-50 rounded-2xl flex items-center justify-center mb-4">
            <Globe className="w-10 h-10 text-blue-300" />
          </div>
          <h3 className="text-lg font-semibold text-slate-700 mb-2">
            {hasActiveFilters ? "Không tìm thấy kết quả" : "Chưa có bookmark nào"}
          </h3>
          <p className="text-sm text-slate-400 max-w-xs mb-6">
            {hasActiveFilters
              ? "Thử thay đổi từ khoá hoặc bộ lọc khác"
              : "Thêm trang web đầu tiên vào thư viện của team"}
          </p>
          {!hasActiveFilters && (
            <button
              onClick={() => setShowModal(true)}
              className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 text-white rounded-xl font-semibold text-sm hover:bg-blue-700 transition-colors"
            >
              <Plus className="w-4 h-4" /> Thêm trang web đầu tiên
            </button>
          )}
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="text-sm text-blue-600 hover:underline"
            >
              Xoá tất cả bộ lọc
            </button>
          )}
        </div>
      ) : (
        <>
          {view === "grid" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {bookmarks.map((bookmark) => (
                <BookmarkCard
                  key={bookmark.id}
                  bookmark={bookmark}
                  onDelete={handleDelete}
                  onTagClick={handleTagFilter}
                  view="grid"
                />
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {bookmarks.map((bookmark) => (
                <BookmarkCard
                  key={bookmark.id}
                  bookmark={bookmark}
                  onDelete={handleDelete}
                  onTagClick={handleTagFilter}
                  view="list"
                />
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-4">
              <button
                onClick={() => fetchBookmarks(page - 1, filters)}
                disabled={page <= 1}
                className="p-2 bg-white border border-slate-200 rounded-lg text-slate-500 hover:text-blue-600 hover:border-blue-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm text-slate-600 font-medium">
                Trang {page} / {totalPages}
              </span>
              <button
                onClick={() => fetchBookmarks(page + 1, filters)}
                disabled={page >= totalPages}
                className="p-2 bg-white border border-slate-200 rounded-lg text-slate-500 hover:text-blue-600 hover:border-blue-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </>
      )}

      {/* Add Bookmark Modal */}
      <AddBookmarkModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        onSuccess={handleBookmarkAdded}
        categories={suggestions.categories}
        popularTags={popularTags}
      />
    </div>
  )
}
