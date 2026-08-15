import { useState, useRef } from "react"
import { extractMaterialsFromText } from "@/app/actions/warehouse-ai"

export function useTransactionAI(allMaterials: any[], selectedItems: any[], setSelectedItems: (items: any[]) => void) {
    const [loading, setLoading] = useState(false)
    const [pasteMode, setPasteMode] = useState(false)
    const [pasteText, setPasteText] = useState("")
    const fileInputRef = useRef<HTMLInputElement>(null)

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return

        setLoading(true)
        try {
            let extractedText = ""

            if (file.name.endsWith('.pdf')) {
                const formData = new FormData()
                formData.append('file', file)
                const res = await fetch('/api/import/pdf', { method: 'POST', body: formData })
                if (!res.ok) {
                    const errorData = await res.json().catch(() => ({}))
                    const errorMsg = errorData.error || errorData.message || "Lỗi không xác định tại Server"
                    const errorDetail = errorData.details ? `\nChi tiết: ${errorData.details}` : ""
                    throw new Error(`${errorMsg}${errorDetail}`)
                }
                const data = await res.json()
                extractedText = data.text
            } else if (file.name.match(/\.(xlsx|xls|csv)$/)) {
                const XLSX = await import('xlsx')
                const arrayBuffer = await file.arrayBuffer()
                const workbook = XLSX.read(arrayBuffer)
                const firstSheet = workbook.Sheets[workbook.SheetNames[0]]
                const jsonData = XLSX.utils.sheet_to_json(firstSheet)
                extractedText = JSON.stringify(jsonData)
            } else {
                throw new Error("Vui lòng tải lên file PDF hoặc Excel (.xlsx, .xls)")
            }

            if (!extractedText || extractedText.trim().length < 5) {
                throw new Error("Không thể trích xuất nội dung từ file này.")
            }

            const aiResults = await extractMaterialsFromText(
                extractedText,
                allMaterials.map(m => ({ code: m.code, name: m.name }))
            )

            const newItems: any[] = []

            if (aiResults && aiResults.length > 0) {
                aiResults.forEach((res: { code: string; quantity?: number }) => {
                    const searchCode = (res.code || "").toString().trim().toUpperCase()
                    if (!searchCode) return

                    const material = allMaterials.find(m =>
                        m.code.toUpperCase() === searchCode ||
                        (m as any).oem_code?.toUpperCase() === searchCode
                    )

                    if (material && !selectedItems.find(i => i.material.id === material.id)) {
                        newItems.push({
                            material,
                            quantity: res.quantity || 1,
                            locationCode: material.inventory_locations?.code || ""
                        })
                    }
                })
            }

            if (newItems.length === 0) {
                const upperText = extractedText.toUpperCase()
                allMaterials.forEach(mat => {
                    if (!mat.code) return
                    const code = mat.code.trim().toUpperCase()
                    if (code.length < 3) return
                    if (upperText.includes(code)) {
                        if (!selectedItems.find(i => i.material.id === mat.id) && !newItems.find(i => i.material.id === mat.id)) {
                            newItems.push({
                                material: mat,
                                quantity: 1,
                                locationCode: mat.inventory_locations?.code || ""
                            })
                        }
                    }
                })
            }

            if (newItems.length > 0) {
                setSelectedItems([...selectedItems, ...newItems])
                alert(`✅ Đã trích xuất thông minh thành công ${newItems.length} dòng vật tư từ file!`)
            } else {
                alert(`⚠️ Không tìm thấy mã vật tư nào hợp lệ trong file này.`)
            }
        } catch (err: any) {
            console.error("Upload Error:", err)
            alert(err.message || "Xảy ra lỗi khi xử lý file")
        } finally {
            setLoading(false)
            if (fileInputRef.current) fileInputRef.current.value = ''
        }
    }

    const handleBulkPaste = async () => {
        if (!pasteText.trim()) return
        setLoading(true)
        try {
            const aiResults = await extractMaterialsFromText(
                pasteText,
                allMaterials.map(m => ({ code: m.code, name: m.name }))
            )

            const newItems: any[] = []
            if (aiResults && aiResults.length > 0) {
                aiResults.forEach((res: { code: string; quantity?: number }) => {
                    const searchCode = (res.code || "").toString().trim().toUpperCase()
                    if (!searchCode) return

                    const material = allMaterials.find(m =>
                        m.code.toUpperCase() === searchCode ||
                        (m as any).oem_code?.toUpperCase() === searchCode
                    )

                    if (material && !selectedItems.find(i => i.material.id === material.id)) {
                        newItems.push({
                            material,
                            quantity: res.quantity || 1,
                            locationCode: material.inventory_locations?.code || ""
                        })
                    }
                })
            }

            if (newItems.length > 0) {
                setSelectedItems([...selectedItems, ...newItems])
                setPasteText("")
                setPasteMode(false)
                alert(`✅ Đã nhận diện thành công ${newItems.length} vật tư!`)
            } else {
                alert("⚠️ Hệ thống không tìm thấy mã vật tư nào hợp lệ trong nội dung bạn dán.")
            }
        } catch (error) {
            console.error(error)
            alert("Lỗi khi xử lý nội dung dán.")
        } finally {
            setLoading(false)
        }
    }

    return {
        loading,
        pasteMode,
        setPasteMode,
        pasteText,
        setPasteText,
        fileInputRef,
        handleFileUpload,
        handleBulkPaste
    }
}
