import { useState, useRef, useEffect } from "react"
import { submitRepairTicketAction } from "@/app/actions/repairActions"
import SignatureCanvas from "react-signature-canvas"
import { Machine } from "@/types"
import { RepairRequestValues } from "@/lib/schemas/repair"
import { uploadToSupabase } from "@/lib/supabaseStorage";
import { optimizeImage } from "@/lib/imageOptimizer";
import { createClient } from "@/utils/supabase/client";
import { searchPublicMachineAction, getPublicProjectsAction } from "@/app/actions/repairActions";

export const useCreateRepairForm = () => {
    const [machine, setMachine] = useState<Machine | null>(null)
    const [manualCode, setManualCode] = useState("")
    const [selectedProject, setSelectedProject] = useState<string>("all")
    const [projects, setProjects] = useState<string[]>([])
    const [searching, setSearching] = useState(false)
    const [loading, setLoading] = useState(false)

    const [submitted, setSubmitted] = useState(false)

    const sigCanvas = useRef<SignatureCanvas>(null)
    const fileInputRef = useRef<HTMLInputElement>(null)
    const supabase = createClient()

    useEffect(() => {
        const fetchMachine = async () => {
            if (manualCode.length < 3) {
                setMachine(null)
                return
            }
            setSearching(true)
            try {
                const searchCode = manualCode.toUpperCase()
                
                const { data, error } = await searchPublicMachineAction(searchCode, selectedProject);
                
                if (data && !error) {
                    setMachine({
                        id: data.id,
                        ...data,
                        project_name: data.project_name || 'BCH'
                    } as any)
                } else {
                    setMachine(null)
                }
            } catch (error) {
                console.error("Error searching machine:", error)
                setMachine(null)
            } finally {
                setSearching(false)
            }
        }

        const timeoutId = setTimeout(fetchMachine, 500)
        return () => clearTimeout(timeoutId)
    }, [manualCode, selectedProject])

    useEffect(() => {
        const fetchProjects = async () => {
            const { data, error } = await getPublicProjectsAction();
            if (data && !error) {
                setProjects(data);
            }
        }
        fetchProjects()
    }, [])



    const reset = () => {
        setManualCode("")
        setMachine(null)
        setSubmitted(false)
        sigCanvas.current?.clear()
    }

    const submitRequest = async (values: RepairRequestValues) => {
        if (!machine) return { error: "Vui lòng chọn mã máy hợp lệ" }
        if (sigCanvas.current?.isEmpty()) return { error: "Vui lòng ký xác nhận!" }

        setLoading(true)
        try {
            let signatureUrl = null

            // Helper to upload file with Supabase Storage
            const uploadFile = async (blob: Blob, path: string): Promise<string> => {
                return await uploadToSupabase(blob, path);
            };

            // 1. Handle Signature
            const signatureBlob = await new Promise<Blob | null>(resolve =>
                sigCanvas.current?.getTrimmedCanvas().toBlob(resolve, 'image/webp', 0.8)
            )

            if (signatureBlob) {
                const fileName = `signatures/sig_${Date.now()}.webp`
                signatureUrl = await uploadFile(signatureBlob, fileName)
            }



            const entryTime = new Date(`${values.entry_date}T${values.entry_hour}:00`).toISOString()
            const ticketHours = parseFloat(values.odo_hours) || 0
            const ticketKm = values.odo_km ? parseFloat(values.odo_km) : 0

            const result = await submitRepairTicketAction({
                p_machine_id: machine.id,
                p_machine_code: machine.code,
                p_entry_time: entryTime,
                p_odo_hours: ticketHours,
                p_odo_km: ticketKm,
                p_operator_name: values.operator_name,
                p_description: values.description,
                p_service_type: values.service_type,
                p_image_url: null,
                p_signature_url: signatureUrl,
                p_project_id: machine.project_id,
                p_project_name: machine.project_name
            });

            if (!result.success) throw new Error(result.error || "Gửi phiếu thất bại.");

            setSubmitted(true)
            return { success: true }
        } catch (error: any) {
            console.error("Submit error:", error)
            return { error: error.message }
        } finally {
            setLoading(false)
        }
    }

    return {
        state: { machine, manualCode, searching, loading, submitted, selectedProject, projects },
        actions: { setManualCode, submitRequest, reset, setSelectedProject },
        refs: { sigCanvas, fileInputRef }
    }
}
