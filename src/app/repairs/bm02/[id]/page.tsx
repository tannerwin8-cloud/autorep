"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import { useParams } from "next/navigation"
import { getRepairTicketPrintDataAction } from "@/app/actions/repairActions"
import { Printer, ArrowLeft, Loader2, Pencil, Check, Download } from "lucide-react"
import { Button } from "@/components/ui/button"
import html2canvas from 'html2canvas'
import { useReportConfig } from "@/hooks/useReportConfig"
import React from "react"

export default function BM02Page() {
    const params = useParams()
    const id = params.id as string
    const [data, setData] = useState<any>(null)
    const [loading, setLoading] = useState(true)
    const [isEditing, setIsEditing] = useState(false)
    const [editableData, setEditableData] = useState<any>({})
    const [dbSigners, setDbSigners] = useState<any[]>([])
    const [projectName, setProjectName] = useState('')
    const { config: reportConfig } = useReportConfig(projectName)

    useEffect(() => {
        async function fetchData() {
            setLoading(true)
            try {
                // Fetch from Server Action bypassing RLS
                const res = await getRepairTicketPrintDataAction(id)
                if (res.success) {
                    const ticket = res.ticket
                    setData(ticket)
                    if (res.signers) setDbSigners(res.signers)
                    
                    setEditableData({
                        ...ticket,
                        estimated_hours: '..........',
                        estimated_minutes: '..........',
                        estimated_month: '.........',
                        estimated_year: '202...',
                        repair_team: ticket.repair_team || '',
                        operator_name: ticket.operator_name || '....................'
                    })
                    // Set projectName for config resolution
                    const m = ticket.machines || {}
                    setProjectName(m.project_name || m.department || '')
                } else {
                    console.error("Fetch BM02 print data failed:", res.error)
                }
            } catch (err) {
                console.error(err)
            } finally {
                setLoading(false)
            }
        }
        fetchData()
    }, [id])

    if (loading) return <div className="flex items-center justify-center min-h-screen"><Loader2 className="animate-spin" /></div>
    if (!data) return <div className="p-8 text-center">Không tìm thấy dữ liệu phiếu.</div>

    const machine = data.machines || {}
    let items = data.repair_ticket_items || []
    
    if (items.length === 0 && data.description) {
        items = [{
            request_content: data.description,
            technical_solution: data.cause || data.technical_solution || '',
            request_notes: ''
        }]
    }

    const dateStr = data.entry_time || data.created_at
    const dateObj = new Date(dateStr)
    const completionDate = data.completion_time


    const getSigner = (dept: string, role: string, entity?: string) => {
        let pool = dbSigners;
        
        const isMatch = (d1: string, d2: string) => {
            if (!d2 || d2 === "GLOBAL") return false;
            return (d1 || "").toLowerCase().includes((d2 || "").toLowerCase());
        };

        if (entity) {
            const matches = dbSigners.filter(s => isMatch(dept, s.department) && s.role === role && s.company_name === entity)
            if (matches.length > 0) return { name: matches[0].name, sign: matches[0].signature_url || "", role: matches[0].role, company: matches[0].company_name }
            
            const globalMatches = dbSigners.filter(s => s.department === "GLOBAL" && s.role === role && s.company_name === entity)
            if (globalMatches.length > 0) return { name: globalMatches[0].name, sign: globalMatches[0].signature_url || "", role: globalMatches[0].role, company: globalMatches[0].company_name }
            
            pool = dbSigners.filter(s => !s.company_name || s.company_name === entity || s.company_name === "Chung")
        }

        let signer = pool.find(s => isMatch(dept, s.department) && s.role === role)
        if (!signer) signer = pool.find(s => s.department === "GLOBAL" && s.role === role)
        return signer ? {
            name: signer.name,
            sign: signer.signature_url || "",
            role: signer.role,
            company: signer.company_name
        } : null
    }

    const dept = (machine.department || machine.project_name || '').toString()
    
    // Detect entity
    const rawProject = data.project_name || machine.project_name || "";
    const detectedEntity = rawProject.toUpperCase().includes("VINALPHA") ? "VINALPHA" : "VINCONS";

    const leaderInfo = getSigner(dept, "Cht / Trưởng ca / Đội trưởng", detectedEntity)
    const repairLeader = getSigner(dept, "Tổ trưởng / Trưởng ca sửa chữa", detectedEntity)

    const handleEditChange = (key: string, value: string) => {
        setEditableData((prev: any) => ({ ...prev, [key]: value }))
    }

    const EditableField = ({ name, value, className = "", placeholder = "..." }: { name: string, value: string, className?: string, placeholder?: string }) => {
        if (isEditing) {
            return (
                <input
                    type="text"
                    value={editableData[name] !== undefined ? editableData[name] : value}
                    onChange={(e) => handleEditChange(name, e.target.value)}
                    className={`bg-yellow-50 border-b border-slate-300 px-1 outline-none text-blue-900 min-w-[50px] ${className}`}
                    placeholder={placeholder}
                />
            )
        }
        return <span className={`data-text ${className}`}>{editableData[name] !== undefined ? editableData[name] : value}</span>
    }

    const handleExportImage = async () => {
        const element = document.querySelector('.page-a4') as HTMLElement
        if (element) {
            try {
                const canvas = await html2canvas(element, {
                    scale: 2,
                    useCORS: true,
                    backgroundColor: '#ffffff'
                } as any)
                const image = canvas.toDataURL("image/png")
                const link = document.createElement('a')
                link.href = image
                link.download = `BM02-${data.machine_code || 'repair'}-${id.slice(0, 8)}.png`
                link.click()
            } catch (err) {
                console.error("Export image failed:", err)
                alert("Lỗi khi xuất ảnh. Vui lòng thử lại.")
            }
        }
    }

    return (
        <div className="bg-slate-50 min-h-screen pb-20 print:bg-white print:pb-0">
            {/* Action Bar */}
            <div className="max-w-4xl mx-auto p-4 flex justify-between items-center print:hidden">
                <Button variant="ghost" onClick={() => window.close()} className="gap-2">
                    <ArrowLeft className="w-4 h-4" /> Đóng
                </Button>
                <div className="flex gap-2">
                    <Button
                        variant={isEditing ? "default" : "outline"}
                        onClick={() => setIsEditing(!isEditing)}
                        className="gap-2"
                    >
                        {isEditing ? <Check className="w-4 h-4" /> : <Pencil className="w-4 h-4" />}
                        {isEditing ? "Xong" : "Chỉnh sửa"}
                    </Button>
                    <Button onClick={handleExportImage} className="gap-2 bg-green-600 hover:bg-green-700">
                        <Download className="w-4 h-4" /> Xuất ảnh
                    </Button>
                    <Button onClick={() => window.print()} className="gap-2 bg-blue-600">
                        <Printer className="w-4 h-4" /> In phiếu (BM02)
                    </Button>
                </div>
            </div>

            <style jsx global>{`
                .page-a4, .page-a4 * {
                    font-family: "Times New Roman", Times, serif !important;
                }
                .info-box {
                    display: grid;
                    grid-template-columns: 1fr 1fr;
                    border-top: 1px solid #000;
                    border-left: 1px solid #000;
                }
                .cell {
                    border-right: 1px solid #000;
                    border-bottom: 1px solid #000;
                    padding: 6px 8px;
                    font-size: 11pt;
                    display: flex;
                    align-items: center;
                }
                .cell.full { grid-column: 1 / -1; }
                .flex-row {
                    display: flex;
                    justify-content: space-between;
                    width: 100%;
                }
                .data-text {
                    font-family: "Times New Roman", Times, serif;
                    font-weight: bold;
                    color: #000;
                    padding-left: 5px;
                }
                .print-table {
                    width: 100%;
                    border-collapse: collapse;
                }
                .print-table th, .print-table td {
                    border: 1px solid #000;
                    padding: 5px;
                    vertical-align: middle;
                }
                .print-table th { font-size: 11pt; }
                .print-table td { font-size: 17px; }
                .print-table th {
                    background-color: #E2EFDA;
                    font-weight: bold;
                    text-align: center;
                }
                .sign-section {
                    display: flex;
                    justify-content: space-between;
                    margin-top: 10px;
                    margin-bottom: 20px;
                    text-align: center;
                }
                .sign-col { width: 32%; }
                .sign-title { font-weight: bold; font-size: 10pt; }
                .sign-note { font-style: italic; font-size: 9pt; }

                @media print {
                    @page {
                        size: A4 landscape;
                        margin: 0;
                    }
                    body {
                        margin: 0;
                        -webkit-print-color-adjust: exact;
                        background: white !important;
                    }
                }
            `}</style>

            {/* Print Content (A4 Landscape per user request) */}
            <div className="page-a4 mx-auto bg-white shadow-2xl p-[10mm] print:shadow-none print:p-0 text-slate-950 font-serif relative" style={{ width: '297mm', minHeight: '210mm', boxSizing: 'border-box' }}>

                {/* Header - Uses dynamic config */}
                <div className="flex justify-between items-start mb-4 border-b-2 border-black pb-2">
                    <div className="flex items-center gap-2 w-[30%]">
                        <div className="relative h-14 w-14 shrink-0">
                            <Image
                                src={reportConfig.logo_url || '/logo_vincons.png'}
                                alt="Company Logo"
                                fill
                                unoptimized
                                style={{
                                    objectFit: 'contain',
                                    filter: 'grayscale(100%) brightness(0%) contrast(200%)'
                                }}
                            />
                        </div>
                        <div className="text-center">
                            <div className="text-[8pt] font-black leading-none uppercase">
                                {(reportConfig.company_name || "CÔNG TY CỔ PHẦN PHÁT TRIỂN\nVÀ ĐẦU TƯ XÂY DỰNG VINCONS").split('\n').map((line, i, arr) => (
                                    <React.Fragment key={i}>{line}{i < arr.length - 1 && <br />}</React.Fragment>
                                ))}
                            </div>
                            <div className="border-t border-slate-900 w-3/4 mx-auto my-0.5"></div>
                            <div className="text-[8pt] font-black uppercase leading-none">{reportConfig.department_name || 'PHÒNG KỸ THUẬT SỬA CHỮA'}</div>
                        </div>
                    </div>

                    <div className="text-center flex-1 w-[40%] pt-2">
                        <h1 className="text-[16pt] font-black uppercase m-0 leading-tight">{reportConfig.bm02_title || 'ĐỀ NGHỊ SỬA CHỮA/ BẢO DƯỠNG'}</h1>
                        <div className="text-[11pt] italic font-medium mt-1">
                            Ngày <span className="data-text">{dateObj.getDate()}</span> tháng <span className="data-text">{dateObj.getMonth() + 1}</span> năm <span className="data-text">{dateObj.getFullYear()}</span>
                        </div>
                    </div>

                    <div className="text-right w-[30%] text-[10pt] pt-2">
                        <div className="font-bold">{reportConfig.bm02_form_code || 'BM02-ĐNSCNT'}</div>
                        <div className="mt-4 italic">Số Phiếu ĐNSC: ..........................................</div>
                        <div className="mt-1 italic">
                            Số Phiếu ĐNCVT: <span className="font-bold not-italic ml-1">{data.material_tickets?.[0]?.ticket_code || '...........................................'}</span>
                        </div>
                    </div>
                </div>

                {/* Info Box */}
                <div className="border border-black text-[11pt]">
                    {/* Row 1 */}
                    <div className="flex border-b border-black">
                        <div className="w-1/2 border-r border-black p-1 pl-2 flex items-center">
                            <strong className="whitespace-nowrap mr-2">Thời gian vào xưởng:</strong>
                            <EditableField name="entry_hour" value={dateObj.getHours().toString().padStart(2, '0')} className="w-8 text-center" />
                            <span className="mx-1">giờ</span>
                            <EditableField name="entry_minute" value={dateObj.getMinutes().toString().padStart(2, '0')} className="w-8 text-center" />
                            <span className="ml-1">phút</span>
                        </div>
                        <div className="w-1/2 p-1 pl-2 flex items-center">
                            <strong className="whitespace-nowrap mr-2">Bộ Phận :</strong>
                            <EditableField name="department_display" value={machine.department || machine.project_name || '...................................................'} className="!font-normal w-full" />
                        </div>
                    </div>

                    {/* Row 2 */}
                    <div className="flex border-b border-black">
                        <div className="w-1/2 border-r border-black p-1 pl-2 flex flex-col gap-1">
                            <div className="flex items-center">
                                <strong className="whitespace-nowrap mr-2">Thời gian dự kiến hoàn thành:</strong>
                                <EditableField name="estimated_hours" value=".........." />
                                <span className="mx-1">Giờ</span>
                                <EditableField name="estimated_minutes" value=".........." />
                                <span className="ml-1">phút</span>
                            </div>
                            <div className="flex items-center">
                                <strong className="whitespace-nowrap mr-2">Dự kiến hoàn thành ngày :</strong>
                                <EditableField name="estimated_day" value=".........." />
                                <span className="mx-1">tháng :</span>
                                <EditableField name="estimated_month" value=".........." />
                                <span className="mx-1">năm</span>
                                <span className="font-bold">202...</span>
                            </div>
                        </div>
                        <div className="w-1/2 flex">
                            <div className="w-1/2 p-1 pl-2 flex items-center">
                                <strong className="whitespace-nowrap mr-2">Số giờ HĐ:</strong>
                                <EditableField name="odo_hours_display" value={data.odo_hours || data.hours_at_repair || '................'} />
                            </div>
                            <div className="w-1/2 p-1 pl-2 flex items-center">
                                <strong className="whitespace-nowrap mr-2">Số km HĐ:</strong>
                                <EditableField name="odo_km_display" value={data.odo_km || data.current_km || '................'} />
                            </div>
                        </div>
                    </div>

                    {/* Row 3 */}
                    <div className="flex">
                        <div className="w-1/2 border-r border-black p-1 pl-2 flex items-center">
                            <strong className="whitespace-nowrap mr-2">Tên thiết bị :</strong>
                            <EditableField name="machine_name" value="...................................................................." className="uppercase font-bold" />
                        </div>
                        <div className="w-1/2 p-1 pl-2 flex items-center justify-between pr-4">
                            <div className="flex items-center">
                                <strong className="whitespace-nowrap mr-2">Logo:</strong>
                                <EditableField name="machine_code" value={machine.code || '................'} className="uppercase font-bold" />
                            </div>
                            <div className="flex items-center w-1/2">
                                <strong className="whitespace-nowrap mr-2">Biển số:</strong>
                                <EditableField name="machine_plate" value={machine.plate_number || '...................................'} className="w-full" />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Table 1: Proposal */}
                <table className="print-table">
                    <thead>
                        <tr>
                            <th className="w-10">STT</th>
                            <th>NỘI DUNG ĐỀ XUẤT SỬA CHỮA/THAY THẾ</th>
                            <th className="w-1/4 uppercase">Phương án SC</th>
                            <th className="w-1/5 uppercase">Ghi chú</th>
                        </tr>
                    </thead>
                    <tbody>
                        {items?.slice(0, 5).map((item: any, idx: number) => (
                            <tr key={idx} className="h-9">
                                <td className="text-center font-bold">{idx + 1}</td>
                                <td className="text-left px-2"><span className="data-text font-serif italic text-[17px]">{item.request_content}</span></td>
                                <td className="px-2 font-medium">{item.technical_solution || ''}</td>
                                <td className="px-2 italic text-slate-600 text-[17px]">{item.request_notes || ''}</td>
                            </tr>
                        ))}
                        {[...Array(Math.max(0, 5 - (items?.length || 0)))].map((_, i) => (
                            <tr key={`empty1-${i}`} className="h-9">
                                <td className="text-center">{(items?.length || 0) + i + 1}</td>
                                <td></td>
                                <td></td>
                                <td></td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                {/* Signatures 1 */}
                <div className="sign-section">
                    <div className="sign-col leading-tight">
                        <div className="sign-title">Nv vận hành</div>
                        <div className="sign-note">(Ký, ghi rõ họ và tên)</div>
                        <div className="h-16 flex items-end justify-center">
                            {(data.signature_requester || data.signature_url) && (
                                <div className="relative h-16 w-32">
                                    <Image
                                        src={data.signature_requester || data.signature_url}
                                        alt="Sign"
                                        fill
                                        className="grayscale contrast-150 mix-blend-multiply"
                                        style={{ objectFit: 'contain' }}
                                    />
                                </div>
                            )}
                        </div>
                        <p className="font-bold mt-2 capitalize text-[10pt] font-serif">{data.operator_name || '....................'}</p>
                    </div>
                    <div className="sign-col leading-tight">
                        <div className="sign-title">Cht / Trưởng ca / Đội trưởng vận hành</div>
                        <div className="sign-note">(Ký, ghi rõ họ và tên)</div>
                        <div className="h-16 flex items-end justify-center">
                            {leaderInfo?.sign && (
                                <div className="relative h-16 w-32">
                                    <Image
                                        src={leaderInfo.sign}
                                        alt="Leader Sign"
                                        fill
                                        className="grayscale contrast-150 mix-blend-multiply"
                                        style={{ objectFit: 'contain' }}
                                    />
                                </div>
                            )}
                        </div>
                        <p className="font-bold mt-2 capitalize text-[10pt] font-serif">{leaderInfo?.name || '....................'}</p>
                    </div>
                    <div className="sign-col leading-tight">
                        <div className="sign-title">Tổ trưởng / Trưởng ca sửa chữa</div>
                        <div className="sign-note">(Ký, ghi rõ họ và tên)</div>
                        <div className="h-16 flex items-end justify-center">
                            {repairLeader?.sign && (
                                <div className="relative h-16 w-32">
                                    <Image
                                        src={repairLeader.sign}
                                        alt="Repair Leader Sign"
                                        fill
                                        className="grayscale contrast-150 mix-blend-multiply"
                                        style={{ objectFit: 'contain' }}
                                    />
                                </div>
                            )}
                        </div>
                        <p className="font-bold mt-2 capitalize text-[10pt] font-serif">{repairLeader?.name || 'Nguyễn Văn Kiểm'}</p>
                    </div>
                </div>

                {/* Section 2: Acceptance */}
                <div className="text-center mt-6 mb-2">
                    <h2 className="text-[14pt] font-black uppercase m-0 leading-tight">NGHIỆM THU & BÀN GIAO SAU SỬA CHỮA, BẢO DƯỠNG</h2>
                    <div className="mt-1 text-[11pt] italic font-medium">
                        Thời gian ra xưởng:
                        <span className="mx-1 font-bold">{completionDate ? new Date(completionDate).getHours().toString().padStart(2, '0') : '............'}</span> giờ
                        <span className="mx-1 font-bold">{completionDate ? new Date(completionDate).getMinutes().toString().padStart(2, '0') : '............'}</span> phút,
                        Ngày <span className="mx-1 font-bold">{completionDate ? new Date(completionDate).getDate().toString().padStart(2, '0') : '............'}</span>
                        tháng <span className="mx-1 font-bold">{completionDate ? (new Date(completionDate).getMonth() + 1).toString().padStart(2, '0') : '............'}</span>
                        năm <span className="font-bold">{completionDate ? new Date(completionDate).getFullYear() : '202...'}</span>
                    </div>

                    {/* Acceptance Table */}
                    <table className="print-table">
                        <thead>
                            <tr>
                                <th className="w-10">STT</th>
                                <th className="uppercase">Nội dung công việc thực hiện / Kết quả</th>
                                <th className="w-1/4 uppercase">Nghiệm thu</th>
                                <th className="w-1/5 uppercase">Ghi chú</th>
                            </tr>
                        </thead>
                        <tbody>
                            {items?.slice(0, 5).map((item: any, idx: number) => (
                                <tr key={idx} className="h-9">
                                    <td className="text-center font-bold">{idx + 1}</td>
                                    <td className="text-left px-2"><span className="data-text font-serif italic text-[17px]">{item.technical_solution}</span></td>
                                    <td className="text-center font-bold">{item.technical_solution ? 'Đạt' : ''}</td>
                                    <td className="px-2 italic text-slate-600 text-[17px]"></td>
                                </tr>
                            ))}
                            {[...Array(Math.max(0, 5 - (items?.length || 0)))].map((_, i) => (
                                <tr key={`empty2-${i}`} className="h-9">
                                    <td className="text-center font-bold">{(items?.length || 0) + i + 1}</td>
                                    <td></td>
                                    <td></td>
                                    <td></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {/* Signatures 2 */}
                    <div className="sign-section mt-4">
                        <div className="sign-col leading-tight">
                            <div className="sign-title">Trưởng ca / Đội trưởng / Nv vận hành</div>
                            <div className="sign-note">(Ký, ghi rõ họ và tên)</div>
                            <div className="h-16 flex items-end justify-center">
                                {(data.signature_requester || data.signature_url) && (
                                    <div className="relative h-16 w-32">
                                        <Image
                                            src={data.signature_requester || data.signature_url}
                                            alt="Sign"
                                            fill
                                            className="grayscale contrast-150 mix-blend-multiply"
                                            style={{ objectFit: 'contain' }}
                                        />
                                    </div>
                                )}
                            </div>
                            <p className="font-bold mt-2 capitalize text-[10pt] font-serif">{data.operator_name || '....................'}</p>
                        </div>
                        <div className="sign-col leading-tight">
                            <div className="sign-title">Nv sửa chữa</div>
                            <div className="sign-note">(Ký, ghi rõ họ và tên)</div>
                            <div className="h-16"></div>
                            <p className="font-bold mt-2 capitalize text-[10pt] font-serif">{data.repair_team || '....................'}</p>
                        </div>
                        <div className="sign-col leading-tight">
                            <div className="sign-title">Tổ trưởng / Trưởng ca KTSC / KTBD</div>
                            <div className="sign-note">(Ký, ghi rõ họ và tên)</div>
                            <div className="h-16 flex items-end justify-center">
                                {repairLeader?.sign && (
                                    <div className="relative h-16 w-32">
                                        <Image
                                            src={repairLeader.sign}
                                            alt="Repair Leader Sign"
                                            fill
                                            className="grayscale contrast-150 mix-blend-multiply"
                                            style={{ objectFit: 'contain' }}
                                        />
                                    </div>
                                )}
                            </div>
                            <p className="font-bold mt-2 capitalize text-[10pt] font-serif">{repairLeader?.name || 'Nguyễn Văn Kiểm'}</p>
                        </div>
                    </div>

                    <div className="absolute bottom-4 right-6 text-[8pt] text-slate-400 font-mono italic">
                        Ref: {id.slice(0, 12)} | Print date: {new Date().toLocaleDateString('vi-VN')}
                    </div>
                </div>

            </div>
        </div>
    )
}
