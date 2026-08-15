import { VehicleHealthReport } from "@/components/reports/VehicleHealthReport"
import { useProjectStore } from "@/store/useProjectStore"

export function VehicleHealthTab() {
    const { selectedProject } = useProjectStore()
    return <VehicleHealthReport projectId={selectedProject || ""} />
}
