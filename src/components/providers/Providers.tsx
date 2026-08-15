"use client"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ReactQueryDevtools } from "@tanstack/react-query-devtools"
import { useEffect, useState } from "react"
import { ProjectProvider } from "@/contexts/ProjectContext"
import { POCartProvider } from "@/contexts/POCartContext"
import { Check, ChevronsUpDown, Folder, Loader2 } from "lucide-react"
import { supabase } from "@/lib/supabaseClient"

export default function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 1000 * 60 * 5, // 5 minutes
        gcTime: 1000 * 60 * 60 * 24, // 24 hours
        refetchOnWindowFocus: false,
        retry: 1,
      },
    },
  }))

  return (
    <QueryClientProvider client={queryClient}>
      <ProjectProvider>
        <POCartProvider>
          {children}
        </POCartProvider>
      </ProjectProvider>
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  )
}
