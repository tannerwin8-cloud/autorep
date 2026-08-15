import { db } from "@/lib/firebaseClient";
import { collection, getDocs, query, where, or } from "firebase/firestore";
import type { EntityCode } from "@/hooks/useGlobalFilter";

export interface FilterOptions {
  projectId?: number | null;
  entity?: EntityCode | string | null;
  status?: string | null;
  /** Số lượng bản ghi tối đa trả về */
  limit?: number;
}

// -------------------------------------------------------------------------
// Hàm chuyên biệt dùng Firestore cho report_signers
// -------------------------------------------------------------------------
export async function getFilteredSigners(
  projectName?: string | null,
  entity?: EntityCode | string | null
) {
  if (!db) return [];
  
  try {
    const signersRef = collection(db, "report_signers");
    
    // In Firestore, we fetch all and filter client-side for complex 'OR' logic 
    // unless we use the new composite filters.
    // For simplicity and since report_signers is a small collection:
    const querySnapshot = await getDocs(signersRef);
    let data = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));

    if (entity) {
        data = data.filter((s: any) => 
            s.company_name === entity || 
            !s.company_name || 
            s.company_name === "Chung"
        );
    }

    if (projectName) {
        data = data.filter((s: any) => 
            s.department === projectName || 
            s.department === "GLOBAL" || 
            s.department === "Chung"
        );
    }

    return data;
  } catch (error) {
    console.error("[getFilteredSigners] Firestore error:", error);
    return [];
  }
}

// -------------------------------------------------------------------------
// Helper chuẩn hóa giá trị company (tránh sai chính tả)
// -------------------------------------------------------------------------
export function normalizeEntity(raw?: string | null): EntityCode | "" {
  if (!raw) return "";
  const upper = raw.toUpperCase().trim();
  if (upper === "VINALPHA") return "VINALPHA";
  if (upper.includes("VINCONS") || upper === "VINCON") return "VINCONS";
  return "";
}

/**
 * Phát hiện pháp nhân từ tên dự án hoặc tên máy.
 * Ưu tiên: VINALPHA nếu tên chứa "VINALPHA".
 */
export function detectEntity(rawProjectName?: string | null): EntityCode {
  const u = (rawProjectName ?? "").toUpperCase();
  // VINALPHA detected if name contains VA (prefix) or VINALPHA (full term)
  if (u.includes("VINALPHA") || u.startsWith("VA ")) return "VINALPHA";
  
  // Default to VINCONS for all other projects like HN, QT, BN...
  return "VINCONS";
}
