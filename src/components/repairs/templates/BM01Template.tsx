import React from 'react'
import Image from 'next/image'
import { ReportConfig } from '@/hooks/useReportConfig'

interface BM01Props {
    data: any
    machine: any
    items: any[]
    materialTicket?: any
    dateObj: Date
    leaderInfo?: any
    repairLeader?: any
    warehouseKeeper?: any
    config?: ReportConfig
}

const DEFAULT_LOGO = '/logo_vincons.png'

export const BM01Template = ({ data, machine, items, materialTicket, dateObj, leaderInfo, repairLeader, warehouseKeeper, config }: BM01Props) => {
    const logoSrc = config?.logo_url || DEFAULT_LOGO
    const companyLines = (config?.company_name || "CÔNG TY CỔ PHẦN PHÁT TRIỂN\nVÀ ĐẦU TƯ XÂY DỰNG VINCONS").split('\n')
    const deptName = config?.department_name || "PHÒNG KỸ THUẬT SỬA CHỮA"
    const title = config?.bm01_title || "ĐỀ NGHỊ CẤP VẬT TƯ SỬA CHỮA & BẢO DƯỠNG"
    const formCode = config?.bm01_form_code || "BM01-ĐNCVT"
    const projectLabel = config?.bm01_project_label || "DA: HN - Cổ Loa"

    return (
        <div className="page-landscape mx-auto bg-white p-[10mm] text-black relative" style={{ width: '297mm', minHeight: '210mm', boxSizing: 'border-box' }}>
            <style>{`
                .page-landscape, .page-landscape * {
                    font-family: "Times New Roman", Times, serif;
                }
                .bordered-table {
                    width: 100%;
                    border-collapse: collapse;
                }
                .bordered-table td, .bordered-table th {
                    border: 1px solid black;
                    padding: 4px 6px;
                    vertical-align: middle;
                }
                .info-grid {
                    width: 100%;
                    border-collapse: collapse;
                    border: 1px solid black;
                    margin-bottom: 0px;
                }
                .info-grid td {
                    border: 1px solid black;
                    padding: 5px;
                    vertical-align: bottom;
                }
            `}</style>

            {/* Header */}
            <div className="flex justify-between items-start mb-2">
                {/* Left: Logo & Company */}
                <div className="flex items-center gap-4 w-[30%]">
                    <div className="relative h-14 w-14 shrink-0">
                        <Image
                            src={logoSrc}
                            alt="Company Logo"
                            fill
                            sizes="(max-width: 768px) 100vw, 33vw"
                            unoptimized
                            style={{
                                objectFit: 'contain',
                                filter: 'grayscale(100%) brightness(0%) contrast(200%)',
                                WebkitFilter: 'grayscale(100%) brightness(0%) contrast(200%)'
                            }}
                        />
                    </div>
                    <div className="text-center">
                        <div className="text-[9pt] font-black uppercase leading-tight">
                            {companyLines.map((line, i) => (
                                <React.Fragment key={i}>{line}{i < companyLines.length - 1 && <br />}</React.Fragment>
                            ))}
                        </div>
                        <div className="border-t border-black w-1/2 mx-auto my-1"></div>
                        <div className="text-[9pt] font-black uppercase leading-tight">{deptName}</div>
                    </div>
                </div>

                {/* Center: Title & Date */}
                <div className="text-center w-[50%] pt-2">
                    <h1 className="text-[14pt] font-black uppercase mb-1 whitespace-nowrap">{title}</h1>
                    <div className="text-[11pt] italic mb-1">
                        Ngày <span className="font-bold px-1">{dateObj.getDate()}</span>
                        tháng <span className="font-bold px-1">{dateObj.getMonth() + 1}</span>
                        năm <span className="font-bold px-1">{dateObj.getFullYear()}</span>
                    </div>
                    <div className="text-[11pt] mt-2">
                        Số Phiếu ĐNCVT:...........................................
                    </div>
                </div>

                {/* Right: Form Code */}
                <div className="w-[20%] text-right">
                    <div className="font-bold text-[10pt] mb-4">{formCode}</div>
                    <div className="font-bold italic text-[10pt]">{projectLabel}</div>
                </div>
            </div>

            {/* Info Grid */}
            <div className="border border-black text-[11pt] mb-0 flex flex-nowrap">
                {/* LEFT BLOCK (65%) */}
                <div className="w-[65%] flex flex-col border-r border-black">
                    <div className="flex border-b border-black h-1/2">
                        <div className="w-[55%] border-r border-black flex items-center p-1 pl-3">
                            <strong className="whitespace-nowrap mr-2">Họ và tên người nhận hàng:</strong>
                            <span className="font-bold capitalize">{data.operator_name || (materialTicket && materialTicket.receiver_name) || ''}</span>
                        </div>
                        <div className="w-[45%] flex items-center p-1 pl-3">
                            <strong className="whitespace-nowrap mr-2">BP sử dụng :</strong>
                            <span>{machine.department || machine.project_name || '...........................................'}</span>
                        </div>
                    </div>
                    <div className="flex h-1/2">
                        <div className="w-[27.5%] border-r border-black flex items-center p-1 pl-3">
                            <strong className="whitespace-nowrap mr-1">Số KM :</strong>
                            <span className="font-bold pl-1">{data.current_km || data.odo_km || '..........'}</span>
                        </div>
                        <div className="w-[27.5%] border-r border-black flex items-center p-1 pl-3">
                            <strong className="whitespace-nowrap mr-1">Số giờ HĐ :</strong>
                            <span className="font-bold pl-1">{data.hours_at_repair || data.odo_hours || '..........'}</span>
                        </div>
                        <div className="w-[45%] flex items-center p-1 pl-3">
                            <strong className="whitespace-nowrap mr-2">Tên thiết bị:</strong>
                        </div>
                    </div>
                </div>

                {/* RIGHT BLOCK (35%) */}
                <div className="w-[35%] flex flex-col">
                    <div className="flex border-b border-black h-1/2">
                        <div className="w-[40%] border-r border-black flex items-center p-1 pl-3">
                            <strong className="whitespace-nowrap mr-2">Logo:</strong>
                            <span className="font-bold text-[11pt]">{machine.code}</span>
                        </div>
                        <div className="w-[60%] flex items-center p-1 pl-3">
                            <strong className="whitespace-nowrap mr-2">Biển số :</strong>
                            <span>.................</span>
                        </div>
                    </div>
                    <div className="h-1/2 flex items-center p-1 pl-3 overflow-hidden">
                        <strong className="whitespace-nowrap mr-2">Lý do xuất kho:</strong>
                        <span className="truncate flex-1" title={data?.repair_ticket_items?.map((i: any) => i.request_content).filter(Boolean).join(', ') || (materialTicket && materialTicket.export_reason) || ''}>
                            {data?.repair_ticket_items?.map((i: any) => i.request_content).filter(Boolean).join(', ') || (materialTicket && materialTicket.export_reason) || '...........................................'}
                        </span>
                    </div>
                </div>
            </div>

            {/* Main Table */}
            <table className="bordered-table text-[11pt] mb-4 border-t-0 mt-[-1px]">
                <thead className="bg-[#e2efda]">
                    <tr>
                        <th className="w-[50px]">STT</th>
                        <th>TÊN VẬT TƯ SỬA CHỮA</th>
                        <th className="w-[120px]">MÃ VẬT TƯ</th>
                        <th className="w-[60px]">ĐVT</th>
                        <th className="w-[80px]">ĐỀ NGHỊ</th>
                        <th className="w-[90px]">THỰC XUẤT</th>
                        <th className="w-[90px]">THU HỒI</th>
                        <th className="w-[150px]">GHI CHÚ</th>
                    </tr>
                </thead>
                <tbody>
                    {items?.map((item: any, idx: number) => (
                        <tr key={idx} className="h-8">
                            <td className="text-center font-bold">{idx + 1}</td>
                            <td className="font-bold">{item.material_name}</td>
                            <td className="text-center"></td>
                            <td className="text-center">{item.unit || 'Cái'}</td>
                            <td className="text-center font-bold">{item.quantity_requested}</td>
                            <td className="text-center font-bold" style={{ color: '#1d4ed8' }}>{item.quantity_issued ?? 0}</td>
                            <td className="text-center font-bold" style={{ color: '#c2410c' }}>{item.quantity_recovered ?? item.quantity_returned ?? 0}</td>
                            <td>{item.material_code || ''} {item.notes ? `- ${item.notes}` : ''}</td>
                        </tr>
                    ))}
                    {[...Array(Math.max(0, 10 - (items?.length || 0)))].map((_, i) => (
                        <tr key={`empty-${i}`} className="h-8">
                            <td className="text-center">{(items?.length || 0) + i + 1}</td>
                            <td></td><td></td><td></td><td></td><td></td><td></td><td></td>
                        </tr>
                    ))}
                </tbody>
            </table>

            {/* Signature Section */}
            <div className="flex text-center text-[10pt] mt-4">
                <div className="w-[20%]">
                    <div className="font-bold">Nv vận hành</div>
                    <div className="italic text-[9pt]">(Ký ,ghi rõ họ và tên )</div>
                    <div className="h-20 flex items-end justify-center">
                        {!config?.hide_signature && (data.signature_requester || data.signature_url) && (
                            <div className="relative h-16 w-24">
                                <Image src={data.signature_requester || data.signature_url} alt="Sign" fill sizes="(max-width: 768px) 100vw, 33vw" unoptimized style={{ objectFit: 'contain', filter: 'grayscale(100%) contrast(200%)', mixBlendMode: 'multiply' }} />
                            </div>
                        )}
                    </div>
                    <p className="font-bold mt-1 capitalize text-[10pt]">{!config?.hide_name ? (data.operator_name || materialTicket?.receiver_name || '....................') : '....................'}</p>
                </div>
                <div className="w-[20%]">
                    <div className="font-bold">Tổ trưởng/trưởng ca QLTB/vận hành</div>
                    <div className="italic text-[9pt]">(Ký ,ghi rõ họ và tên )</div>
                    <div className="h-20 flex items-end justify-center">
                        {!(config?.signer_overrides?.[leaderInfo?.id]?.hide_signature ?? config?.hide_signature) && leaderInfo?.sign && (
                            <div className="relative h-16 w-24">
                                <Image src={leaderInfo.sign} alt="Leader Sign" fill sizes="(max-width: 768px) 100vw, 33vw" unoptimized className="grayscale contrast-150 mix-blend-multiply" style={{ objectFit: 'contain' }} />
                            </div>
                        )}
                    </div>
                    <div className="mt-1 leading-tight flex flex-col items-center">
                        <p className="font-bold capitalize text-[10pt]">
                            {!(config?.signer_overrides?.[leaderInfo?.id]?.hide_name ?? config?.hide_name) ? (leaderInfo?.name || '') : ''}
                        </p>
                    </div>
                </div>
                <div className="w-[20%]">
                    <div className="font-bold">Thủ kho</div>
                    <div className="italic text-[9pt]">(Ký ,ghi rõ họ và tên )</div>
                    <div className="h-20 flex items-end justify-center">
                        {!(config?.signer_overrides?.[warehouseKeeper?.id]?.hide_signature ?? config?.hide_signature) && warehouseKeeper?.sign && (
                            <div className="relative h-16 w-24">
                                <Image src={warehouseKeeper.sign} alt="Warehouse Keeper Sign" fill sizes="(max-width: 768px) 100vw, 33vw" unoptimized className="grayscale contrast-150 mix-blend-multiply" style={{ objectFit: 'contain' }} />
                            </div>
                        )}
                    </div>
                    <div className="mt-1 leading-tight flex flex-col items-center">
                        <p className="font-bold capitalize text-[10pt]">
                            {!(config?.signer_overrides?.[warehouseKeeper?.id]?.hide_name ?? config?.hide_name) ? (data.warehouse_keeper || warehouseKeeper?.name || '....................') : '....................'}
                        </p>
                    </div>
                </div>
                <div className="w-[20%]">
                    <div className="font-bold">Nv sửa chữa</div>
                    <div className="italic text-[9pt]">(Ký ,ghi rõ họ và tên )</div>
                    <div className="h-20"></div>
                    <p className="font-bold mt-1 capitalize text-[10pt]">{!config?.hide_name ? (data.repair_team || '....................') : '....................'}</p>
                </div>
                <div className="w-[20%]">
                    <div className="font-bold">Tổ trưởng / trưởng ca</div>
                    <div className="italic text-[9pt]">(Ký ,ghi rõ họ và tên )</div>
                    <div className="h-20 flex items-end justify-center">
                        {!(config?.signer_overrides?.[repairLeader?.id]?.hide_signature ?? config?.hide_signature) && repairLeader?.sign && (
                            <div className="relative h-16 w-24">
                                <Image src={repairLeader.sign} alt="Repair Leader Sign" fill sizes="(max-width: 768px) 100vw, 33vw" unoptimized className="grayscale contrast-150 mix-blend-multiply" style={{ objectFit: 'contain' }} />
                            </div>
                        )}
                    </div>
                    <div className="mt-1 leading-tight flex flex-col items-center">
                        <p className="font-bold capitalize text-[10pt]">
                            {!(config?.signer_overrides?.[repairLeader?.id]?.hide_name ?? config?.hide_name) ? (repairLeader?.name || '....................') : '....................'}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    )
}
