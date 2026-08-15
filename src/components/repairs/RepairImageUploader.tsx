"use client";

import { useState, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Loader2, UploadCloud, X, ImageIcon } from "lucide-react";
import { toast } from "@/hooks/use-toast";

interface RepairImageUploaderProps {
    repairId: string;
    ticketCode: string;
    onUploadSuccess?: (links: string[]) => void;
}

interface PreviewFile {
    file: File;
    preview: string;
}

export function RepairImageUploader({ repairId, ticketCode, onUploadSuccess }: RepairImageUploaderProps) {
    const [files, setFiles] = useState<PreviewFile[]>([]);
    const [uploading, setUploading] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    // Hàm nén ảnh bằng HTML5 Canvas
    const compressImage = async (file: File): Promise<File> => {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = (event) => {
                const img = new Image();
                img.src = event.target?.result as string;
                img.onload = () => {
                    const canvas = document.createElement("canvas");
                    let width = img.width;
                    let height = img.height;

                    // Giới hạn kích thước tối đa 1280px để ảnh nhẹ mà vẫn nét
                    const MAX_SIZE = 1280;
                    if (width > height && width > MAX_SIZE) {
                        height *= MAX_SIZE / width;
                        width = MAX_SIZE;
                    } else if (height > MAX_SIZE) {
                        width *= MAX_SIZE / height;
                        height = MAX_SIZE;
                    }

                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext("2d");
                    if (!ctx) return resolve(file);

                    ctx.drawImage(img, 0, 0, width, height);

                    // Nén sang JPEG với chất lượng 70% (0.7)
                    canvas.toBlob(
                        (blob) => {
                            if (!blob) return resolve(file);
                            const newFile = new File([blob], file.name.replace(/\.[^/.]+$/, ".jpg"), {
                                type: "image/jpeg",
                                lastModified: Date.now(),
                            });
                            resolve(newFile);
                        },
                        "image/jpeg",
                        0.7
                    );
                };
                img.onerror = () => resolve(file); // Lỗi thì trả về file gốc
            };
            reader.onerror = () => resolve(file);
        });
    };

    const addFiles = (newFiles: File[]) => {
        const imageFiles = newFiles.filter(f => f.type.startsWith("image/"));
        const previews: PreviewFile[] = imageFiles.map(file => ({
            file,
            preview: URL.createObjectURL(file),
        }));
        setFiles(prev => [...prev, ...previews]);
    };

    const handleDrop = useCallback((e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(false);
        addFiles(Array.from(e.dataTransfer.files));
    }, []);

    const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(true);
    }, []);

    const handleDragLeave = useCallback(() => setIsDragging(false), []);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) addFiles(Array.from(e.target.files));
    };

    const handleRemove = (index: number) => {
        setFiles(prev => {
            URL.revokeObjectURL(prev[index].preview);
            return prev.filter((_, i) => i !== index);
        });
    };

    const handleUpload = async () => {
        if (files.length === 0) return;
        setUploading(true);

        try {
            const formData = new FormData();
            formData.append("repairId", repairId);
            formData.append("ticketCode", ticketCode);
            
            // Nén tất cả ảnh trước khi đưa vào formData
            const compressedFiles = await Promise.all(
                files.map(pf => compressImage(pf.file))
            );
            compressedFiles.forEach(file => formData.append("files", file));

            // Upload qua API route (lên thẳng Google Drive)
            const response = await fetch("/api/upload", {
                method: "POST",
                body: formData,
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || "Tải ảnh thất bại");
            }

            const data = await response.json();

            toast({
                title: "Tải lên thành công!",
                description: `Đã tải ${files.length} ảnh lên Google Drive.`,
            });

            files.forEach(f => URL.revokeObjectURL(f.preview));
            setFiles([]);

            if (onUploadSuccess && data.links) {
                onUploadSuccess(data.links);
            }
        } catch (error: any) {
            console.error("Upload error:", error);
            toast({
                title: "Lỗi tải lên",
                description: error.message,
                variant: "destructive",
            });
        } finally {
            setUploading(false);
        }
    };

    return (
        <div className="space-y-4">
            {/* Drop Zone */}
            <div
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onClick={() => inputRef.current?.click()}
                className={[
                    "relative flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed cursor-pointer transition-all duration-200 py-8 px-4 select-none",
                    isDragging
                        ? "border-blue-500 bg-blue-50 scale-[1.01]"
                        : "border-slate-200 bg-slate-50 hover:border-blue-400 hover:bg-blue-50/40",
                ].join(" ")}
            >
                <input
                    ref={inputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleFileChange}
                />
                <div className={[
                    "flex items-center justify-center w-12 h-12 rounded-2xl transition-colors",
                    isDragging ? "bg-blue-100 text-blue-600" : "bg-slate-100 text-slate-400"
                ].join(" ")}>
                    <UploadCloud className="w-6 h-6" />
                </div>
                <div className="text-center">
                    <p className={["text-sm font-semibold transition-colors", isDragging ? "text-blue-600" : "text-slate-600"].join(" ")}>
                        {isDragging ? "Thả ảnh vào đây..." : "Kéo & thả ảnh vào đây"}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                        hoặc <span className="text-blue-500 underline">click để chọn tệp</span>
                    </p>
                </div>
                <p className="text-[10px] text-slate-300 font-medium">Hỗ trợ JPG, PNG, WEBP — nhiều ảnh cùng lúc</p>
            </div>

            {/* Image Previews */}
            {files.length > 0 && (
                <div className="space-y-3">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                        {files.length} ảnh đã chọn
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                        {files.map((pf, idx) => (
                            <div key={idx} className="relative group rounded-xl overflow-hidden aspect-square bg-slate-100 border border-slate-200">
                                <img
                                    src={pf.preview}
                                    alt={pf.file.name}
                                    className="w-full h-full object-cover"
                                />
                                <div className="absolute bottom-0 inset-x-0 bg-black/50 px-1.5 py-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <p className="text-[9px] text-white truncate">{pf.file.name}</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={(e) => { e.stopPropagation(); handleRemove(idx); }}
                                    disabled={uploading}
                                    className="absolute top-1 right-1 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600 disabled:opacity-50"
                                >
                                    <X className="w-3 h-3" />
                                </button>
                            </div>
                        ))}
                    </div>

                    <Button
                        onClick={handleUpload}
                        disabled={uploading}
                        className="w-full h-11 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-md shadow-blue-200 transition-all active:scale-[0.98]"
                    >
                        {uploading ? (
                            <>
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                Đang tải lên {files.length} ảnh...
                            </>
                        ) : (
                            <>
                                <UploadCloud className="w-4 h-4 mr-2" />
                                Tải lên {files.length} ảnh
                            </>
                        )}
                    </Button>
                </div>
            )}
        </div>
    );
}
