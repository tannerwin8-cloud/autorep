import { useState, useEffect } from "react";
import { uploadToSupabase } from "@/lib/supabaseStorage";
import { optimizeImage } from "@/lib/imageOptimizer";

export const useOdoImageUpload = (initialPreview: string | null) => {
    const [newOdoImage, setNewOdoImage] = useState<File | null>(null);
    const [odoImagePreview, setOdoImagePreview] = useState<string | null>(initialPreview);

    useEffect(() => {
        if (newOdoImage) {
            const url = URL.createObjectURL(newOdoImage);
            setOdoImagePreview(url);
            return () => URL.revokeObjectURL(url);
        }
    }, [newOdoImage]);

    const uploadOdoImage = async (repairId: string) => {
        if (!newOdoImage) return null;

        try {
            // 1. Optimize image (Convert to WebP and compress)
            const optimizedBlob = await optimizeImage(newOdoImage, 1024, 0.6)
            
            // 2. Upload to Supabase
            const fileName = `odo/odo_update_${repairId}_${Date.now()}.webp`;
            return await uploadToSupabase(optimizedBlob as any, fileName);
        } catch (error) {
            console.error("Supabase image upload error:", error);
            return null;
        }
    };

    return { newOdoImage, setNewOdoImage, odoImagePreview, setOdoImagePreview, uploadOdoImage };
};
