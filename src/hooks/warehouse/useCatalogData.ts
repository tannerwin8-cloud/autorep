import { useState, useMemo, useEffect, useCallback } from "react"
import { db } from "@/lib/firebaseClient"
import { collection, getDocs, query, where, orderBy, limit, startAfter, doc, getDoc, updateDoc } from "firebase/firestore"
import { updateMaterialCompatibleModelsAction, syncWarehouseModelsFromMaintenanceAction } from "@/app/actions/warehouseActions"
import { useProjectContext } from "@/contexts/ProjectContext"
import maintenanceDataRaw from '@/data/maintenance_data.json'

export function useCatalogData() {
    const { currentProjectId } = useProjectContext()

    const [warehouseMaterials, setWarehouseMaterials] = useState<any[]>([])
    const [totalMaterials, setTotalMaterials] = useState(0)
    const [loading, setLoading] = useState(false)
    const [loadingMore, setLoadingMore] = useState(false)
    const [page, setPage] = useState(0)
    const ITEMS_PER_PAGE = 20

    const [machines, setMachines] = useState<{ code: string; name: string; model?: string }[]>([])
    const [activeModels, setActiveModels] = useState<string[]>([])
    const [availableModelsFromGuide, setAvailableModelsFromGuide] = useState<string[]>([])
    const [isSyncing, setIsSyncing] = useState(false)
    const [isClearing, setIsClearing] = useState(false)

    // ── Fetch vật tư phân trang ──────────────────────────
    const [lastDoc, setLastDoc] = useState<any>(null)

    const fetchMaterials = useCallback(async (isLoadMore = false) => {
        if (isLoadMore) setLoadingMore(true)
        else {
            setLoading(true)
            setLastDoc(null)
        }

        try {
            const colRef = collection(db, 'warehouse_materials');
            let q = query(colRef, orderBy('code', 'asc'), limit(ITEMS_PER_PAGE));

            if (currentProjectId !== 'all') {
                q = query(q, where('project_id', '==', parseInt(String(currentProjectId))));
            }

            if (isLoadMore && lastDoc) {
                q = query(q, startAfter(lastDoc));
            }

            const snapshot = await getDocs(q);
            const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

            if (isLoadMore) {
                setWarehouseMaterials(prev => [...prev, ...data])
                setPage(prev => prev + 1)
            } else {
                setWarehouseMaterials(data)
                setPage(0)
            }
            
            if (snapshot.docs.length > 0) {
                setLastDoc(snapshot.docs[snapshot.docs.length - 1]);
            }
            
            setTotalMaterials(isLoadMore ? warehouseMaterials.length + data.length : data.length);
        } catch (err) {
            console.error("Error fetching materials:", err)
        } finally {
            setLoading(false)
            setLoadingMore(false)
        }
    }, [currentProjectId, page, lastDoc, warehouseMaterials.length])

    // ── Fetch danh sách model duy nhất từ DB ─────────────
    const fetchActiveModels = useCallback(async () => {
        try {
            const colRef = collection(db, 'warehouse_materials');
            const q = query(colRef, where('compatible_models', '!=', null));
            const snapshot = await getDocs(q);

            const models = new Set<string>()
            snapshot.docs.forEach(doc => {
                const m = doc.data();
                if (Array.isArray(m.compatible_models)) {
                    m.compatible_models.forEach((model: string) => { if (model) models.add(model) })
                }
            })
            setActiveModels(Array.from(models).sort())
        } catch (err) {
            console.error("Error fetching active models:", err)
        }
    }, [])

    // ── Fetch model từ file bảo dưỡng (JSON + DB) ────────
    useEffect(() => {
        const fetchModelsFromGuide = async () => {
            try {
                const jsonModels = new Set<string>()
                const dataRaw = maintenanceDataRaw as any
                if (dataRaw.assets) dataRaw.assets.forEach((a: any) => { if (a.model) jsonModels.add(a.model) })
                if (dataRaw.models) dataRaw.models.forEach((m: any) => { if (m.model) jsonModels.add(m.model) })

                const snapshot = await getDocs(collection(db, 'maintenance_standards'));
                snapshot.docs.forEach(doc => {
                    const m = doc.data();
                    if (m.model_ref) jsonModels.add(m.model_ref);
                });

                setAvailableModelsFromGuide(Array.from(jsonModels).sort())
            } catch (err) {
                console.error("Error fetching models from guide:", err)
            }
        }
        fetchModelsFromGuide()
    }, [])

    // ── Fetch machines cho autocomplete ──────────────────
    useEffect(() => {
        getDocs(collection(db, 'machines')).then((snapshot) => {
            const data = snapshot.docs.map(d => ({ code: d.data().code, name: d.data().name, model: d.data().model }));
            setMachines(data)
        })
    }, [])

    // ── Init & refresh on project change ─────────────────
    useEffect(() => { fetchMaterials() }, [currentProjectId])
    useEffect(() => { fetchActiveModels() }, [warehouseMaterials])

    // ── Thêm vật tư vào model ─────────────────────────────
    const handleAddPartToModel = async (modelName: string, materialCode: string) => {
        try {
            const colRef = collection(db, 'warehouse_materials');
            const q = query(colRef, where('code', '==', materialCode));
            const snapshot = await getDocs(q);

            if (snapshot.empty) return;
            const mDoc = snapshot.docs[0];
            const material = mDoc.data();

            const currentModels = material.compatible_models || []
            if (currentModels.includes(modelName)) {
                alert("Vật tư này đã có trong model!")
                return
            }

            const result = await updateMaterialCompatibleModelsAction(mDoc.id, [...currentModels, modelName]);

            if (!result.success) throw new Error(result.error);
            fetchMaterials()
            fetchActiveModels()
            alert("✅ Đã thêm vật tư vào model thành công!")
        } catch (err) {
            console.error(err)
            alert("❌ Lỗi khi thêm vật tư")
        }
    }

    // ── Xóa vật tư khỏi model ────────────────────────────
    const handleRemovePartFromModel = async (modelName: string, materialCode: string) => {
        if (!confirm(`Bạn có chắc muốn xóa mã ${materialCode} khỏi model ${modelName}?`)) return

        try {
            const colRef = collection(db, 'warehouse_materials');
            const q = query(colRef, where('code', '==', materialCode));
            const snapshot = await getDocs(q);

            if (snapshot.empty) return;
            const mDoc = snapshot.docs[0];
            const material = mDoc.data();

            const newModels = (material.compatible_models || []).filter((m: string) => m !== modelName)

            const result = await updateMaterialCompatibleModelsAction(mDoc.id, newModels);

            if (!result.success) throw new Error(result.error);
            fetchMaterials()
            fetchActiveModels()
            alert("✅ Đã xóa vật tư khỏi model!")
        } catch (err) {
            console.error(err)
            alert("❌ Lỗi khi xóa vật tư")
        }
    }

    // ── Xóa tất cả model ─────────────────────────────────
    const handleClearAllModels = async () => {
        if (!confirm("⚠️ Bạn có chắc muốn XÓA TẤT CẢ các model trong danh mục? Thao tác này sẽ gỡ bỏ các liên kết vật tư hiện có (không xóa vật tư).")) return

        setIsClearing(true)
        try {
            const colRef = collection(db, 'warehouse_materials');
            let q = query(colRef, where('compatible_models', '!=', null));
            
            if (currentProjectId !== 'all') {
                q = query(q, where('project_id', '==', parseInt(String(currentProjectId))));
            }

            const snapshot = await getDocs(q);
            const promises = snapshot.docs.map(d => updateMaterialCompatibleModelsAction(d.id, []));
            await Promise.all(promises);

            fetchMaterials()
            alert("✅ Đã xóa toàn bộ model. Danh mục hiện đang trống.")
        } catch (err) {
            console.error(err)
            alert("❌ Lỗi khi xóa model")
        } finally {
            setIsClearing(false)
        }
    }

    // ── Auto-Map từ bảo dưỡng ────────────────────────────
    const handleAutoMap = async () => {
        setIsSyncing(true)
        try {
            const result = await syncWarehouseModelsFromMaintenanceAction();
            if (!result.success) throw new Error(result.error);
            alert("✅ Đã tự động Nhúng (Map) dữ liệu Phụ tùng trùng khớp từ Bảng Bảo Dưỡng vào Kho thành công! F5 để làm mới.")
            window.location.reload()
        } catch (e: unknown) {
            const message = e instanceof Error ? e.message : String(e)
            alert("❌ Lỗi đồng bộ Auto-Map: " + message)
        } finally {
            setIsSyncing(false)
        }
    }

    // ── Filtered models (by search) ───────────────────────
    const getFilteredModels = (searchTerm: string) => {
        if (!searchTerm) return activeModels
        const lower = searchTerm.toLowerCase()
        return activeModels.filter(m => m.toLowerCase().includes(lower))
    }

    return {
        // State
        currentProjectId,
        warehouseMaterials,
        totalMaterials,
        loading,
        loadingMore,
        machines,
        activeModels,
        availableModelsFromGuide,
        isSyncing,
        isClearing,
        // Actions
        fetchMaterials,
        fetchActiveModels,
        handleAddPartToModel,
        handleRemovePartFromModel,
        handleClearAllModels,
        handleAutoMap,
        getFilteredModels,
    }
}
