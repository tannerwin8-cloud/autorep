import React from 'react'
import Image from 'next/image'
import { ReportConfig } from '@/hooks/useReportConfig'

interface BM02Props {
    data: any
    machine: any
    items: any[]
    id: string
    dateObj: Date
    completionDate?: string
    leaderInfo?: any
    repairLeader?: any
    materialTicket?: any
    config?: ReportConfig
}

const DEFAULT_LOGO = '/logo_vincons.png'

export const BM02Template = ({ data, machine, items, id, dateObj, completionDate, leaderInfo, repairLeader, materialTicket, config }: BM02Props) => {
    const logoSrc = config?.logo_url || DEFAULT_LOGO
    const companyLines = (config?.company_name || "CÔNG TY CỔ PHẦN PHÁT TRIỂN\nVÀ ĐẦU TƯ XÂY DỰNG VINCONS").split('\n')
    const deptName = config?.department_name || "PHÒNG KỸ THUẬT SỬA CHỮA"
    const title = config?.bm02_title || "ĐỀ NGHỊ SỬA CHỮA/ BẢO DƯỠNG"
    const formCode = config?.bm02_form_code || "BM02-ĐNSCNT"

    return (
        <div className="page-a4 mx-auto bg-white p-[10mm] text-slate-950 font-serif relative" style={{ width: '297mm', minHeight: '210mm', boxSizing: 'border-box' }}>
            <style>{`
                .page-a4, .page-a4 * {
                    font-family: "Times New Roman", Times, serif !important;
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
                .print-table th { font-size: 11pt; background-color: #E2EFDA; font-weight: bold; text-align: center; }
                .print-table td { font-size: 17px; }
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
            `}</style>

            {/* Header */}
            <div className="flex justify-between items-start mb-4 border-b-2 border-black pb-2">
                <div className="flex items-center gap-2 w-[30%]">
                    <div className="relative h-14 w-14 shrink-0">
                        <Image
                            src={logoSrc}
                            alt="Company Logo"
                            fill
                            sizes="(max-width: 768px) 100vw, 33vw"
                            unoptimized
                            style={{
                                objectFit: 'contain',
                                filter: 'grayscale(100%) brightness(0%)'
                            }}
                        />
                    </div>
                    <div className="text-center">
                        <div className="text-[8pt] font-black leading-none uppercase">
                            {companyLines.map((line, i) => (
                                <React.Fragment key={i}>{line}{i < companyLines.length - 1 && <br />}</React.Fragment>
                            ))}
                        </div>
                        <div className="border-t border-slate-900 w-3/4 mx-auto my-0.5"></div>
                        <div className="text-[8pt] font-black uppercase leading-none">{deptName}</div>
                    </div>
                </div>

                <div className="text-center flex-1 w-[40%] pt-2">
                    <h1 className="text-[16pt] font-black uppercase m-0 leading-tight">{title}</h1>
                    <div className="text-[11pt] italic font-medium mt-1">
                        Ngày <span className="data-text">{dateObj.getDate()}</span> tháng <span className="data-text">{dateObj.getMonth() + 1}</span> năm <span className="data-text">{dateObj.getFullYear()}</span>
                    </div>
                </div>

                <div className="text-right w-[30%] text-[10pt] pt-2">
                    <div className="font-bold">{formCode}</div>
                    <div className="mt-4 italic">Số Phiếu ĐNSC: ..........................................</div>
                    <div className="mt-1 italic">
                        Số Phiếu ĐNCVT: <span className="font-bold not-italic ml-1">{materialTicket?.ticket_code || '...........................................'}</span>
                    </div>
                </div>
            </div>

            {/* Info Box */}
            <div className="border border-black text-[11pt]">
                {/* Row 1 */}
                <div className="flex border-b border-black">
                    <div className="w-1/2 border-r border-black p-1 pl-2 flex items-center">
                        <strong className="whitespace-nowrap mr-2">Thời gian vào xưởng:</strong>
                        <span className="data-text w-8 text-center">{dateObj.getHours().toString().padStart(2, '0')}</span>
                        <span className="mx-1">giờ</span>
                        <span className="data-text w-8 text-center">{dateObj.getMinutes().toString().padStart(2, '0')}</span>
                        <span className="ml-1">phút</span>
                    </div>
                    <div className="w-1/2 p-1 pl-2 flex items-center">
                        <strong className="whitespace-nowrap mr-2">Bộ Phận :</strong>
                        <span className="data-text !font-normal w-full">{machine.department || machine.project_name || '...................................................'}</span>
                    </div>
                </div>

                {/* Row 2 */}
                <div className="flex border-b border-black">
                    <div className="w-1/2 border-r border-black p-1 pl-2 flex flex-col gap-1">
                        <div className="flex items-center">
                            <strong className="whitespace-nowrap mr-2">Thời gian dự kiến hoàn thành:</strong>
                            <span className="data-text">..........</span>
                            <span className="mx-1">Giờ</span>
                            <span className="data-text">..........</span>
                            <span className="ml-1">phút</span>
                        </div>
                        <div className="flex items-center">
                            <strong className="whitespace-nowrap mr-2">Dự kiến hoàn thành ngày :</strong>
                            <span className="data-text">..........</span>
                            <span className="mx-1">tháng :</span>
                            <span className="data-text">..........</span>
                            <span className="mx-1">năm</span>
                            <span className="font-bold">202...</span>
                        </div>
                    </div>
                    <div className="w-1/2 flex">
                        <div className="w-1/2 p-1 pl-2 flex items-center">
                            <strong className="whitespace-nowrap mr-2">Số giờ HĐ:</strong>
                            <span className="data-text">{data.odo_hours || data.hours_at_repair || '................'}</span>
                        </div>
                        <div className="w-1/2 p-1 pl-2 flex items-center">
                            <strong className="whitespace-nowrap mr-2">Số km HĐ:</strong>
                            <span className="data-text">{data.odo_km || data.current_km || '................'}</span>
                        </div>
                    </div>
                </div>

                {/* Row 3 */}
                <div className="flex">
                    <div className="w-1/2 border-r border-black p-1 pl-2 flex items-center">
                        <strong className="whitespace-nowrap mr-2">Tên thiết bị :</strong>
                        <span className="data-text uppercase font-bold">....................................................................</span>
                    </div>
                    <div className="w-1/2 p-1 pl-2 flex items-center justify-between pr-4">
                        <div className="flex items-center">
                            <strong className="whitespace-nowrap mr-2">Logo:</strong>
                            <span className="data-text uppercase font-bold">{machine.code || '................'}</span>
                        </div>
                        <div className="flex items-center w-1/2">
                            <strong className="whitespace-nowrap mr-2">Biển số:</strong>
                            <span className="data-text w-full">{machine.plate_number || '...................................'}</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Table 1 */}
            <table className="print-table mt-[10px] mb-[20px]">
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
                            <td></td><td></td><td></td>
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
                        {!config?.hide_signature && (data.signature_requester || data.signature_url) && (
                            <div className="relative h-16 w-32">
                                <Image src={data.signature_requester || data.signature_url} alt="Sign" fill sizes="(max-width: 768px) 100vw, 33vw" unoptimized className="grayscale contrast-150 mix-blend-multiply" style={{ objectFit: 'contain' }} />
                            </div>
                        )}
                    </div>
                    <p className="font-bold mt-2 capitalize text-[10pt] font-serif">{!config?.hide_name ? (data.operator_name || '....................') : '....................'}</p>
                </div>
                <div className="sign-col leading-tight">
                    <div className="sign-title">Cht / Trưởng ca / Đội trưởng vận hành</div>
                    <div className="sign-note">(Ký, ghi rõ họ và tên)</div>
                    <div className="h-16 flex items-end justify-center">
                        {!(config?.signer_overrides?.[leaderInfo?.id]?.hide_signature ?? config?.hide_signature) && leaderInfo?.sign && (
                            <div className="relative h-16 w-32">
                                <Image src={leaderInfo.sign} alt="Leader Sign" fill sizes="(max-width: 768px) 100vw, 33vw" unoptimized className="grayscale contrast-150 mix-blend-multiply" style={{ objectFit: 'contain' }} />
                            </div>
                        )}
                    </div>
                    <div className="mt-2 leading-tight flex flex-col items-center">
                        <p className="font-bold capitalize text-[10pt] font-serif">
                            {!(config?.signer_overrides?.[leaderInfo?.id]?.hide_name ?? config?.hide_name) ? (leaderInfo?.name || '....................') : '....................'}
                        </p>
                    </div>
                </div>
                <div className="sign-col leading-tight">
                    <div className="sign-title">Tổ trưởng / Trưởng ca sửa chữa</div>
                    <div className="sign-note">(Ký, ghi rõ họ và tên)</div>
                    <div className="h-16 flex items-end justify-center">
                        {!(config?.signer_overrides?.[repairLeader?.id]?.hide_signature ?? config?.hide_signature) && repairLeader?.sign && (
                            <div className="relative h-16 w-32">
                                <Image src={repairLeader.sign} alt="Repair Leader Sign" fill sizes="(max-width: 768px) 100vw, 33vw" unoptimized className="grayscale contrast-150 mix-blend-multiply" style={{ objectFit: 'contain' }} />
                            </div>
                        )}
                    </div>
                    <div className="mt-2 leading-tight flex flex-col items-center">
                        <p className="font-bold capitalize text-[10pt] font-serif">
                            {!(config?.signer_overrides?.[repairLeader?.id]?.hide_name ?? config?.hide_name) ? (repairLeader?.name || '....................') : '....................'}
                        </p>
                    </div>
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
                                <td></td><td></td><td></td>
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
                            {!config?.hide_signature && (data.signature_requester || data.signature_url) && (
                                <div className="relative h-16 w-32">
                                    <Image src={data.signature_requester || data.signature_url} alt="Sign" fill sizes="(max-width: 768px) 100vw, 33vw" unoptimized className="grayscale contrast-150 mix-blend-multiply" style={{ objectFit: 'contain' }} />
                                </div>
                            )}
                        </div>
                        <p className="font-bold mt-2 capitalize text-[10pt] font-serif">{!config?.hide_name ? (data.operator_name || '....................') : '....................'}</p>
                    </div>
                    <div className="sign-col leading-tight">
                        <div className="sign-title">Nv sửa chữa</div>
                        <div className="sign-note">(Ký, ghi rõ họ và tên)</div>
                        <div className="h-16"></div>
                        <p className="font-bold mt-2 capitalize text-[10pt] font-serif">{!config?.hide_name ? (data.repair_team || '....................') : '....................'}</p>
                    </div>
                    <div className="sign-col leading-tight">
                        <div className="sign-title">Tổ trưởng / Trưởng ca KTSC / KTBD</div>
                        <div className="sign-note">(Ký, ghi rõ họ và tên)</div>
                        <div className="h-16 flex items-end justify-center">
                            {!(config?.signer_overrides?.[repairLeader?.id]?.hide_signature ?? config?.hide_signature) && repairLeader?.sign && (
                                <div className="relative h-16 w-32">
                                    <Image src={repairLeader.sign} alt="Repair Leader Sign" fill sizes="(max-width: 768px) 100vw, 33vw" unoptimized className="grayscale contrast-150 mix-blend-multiply" style={{ objectFit: 'contain' }} />
                                </div>
                            )}
                        </div>
                        <div className="mt-2 leading-tight flex flex-col items-center">
                            <p className="font-bold capitalize text-[10pt] font-serif">
                                {!(config?.signer_overrides?.[repairLeader?.id]?.hide_name ?? config?.hide_name) ? (repairLeader?.name || '....................') : '....................'}
                            </p>
                        </div>
                    </div>
                </div>

                <div className="absolute bottom-4 right-6 text-[8pt] text-slate-400 font-mono italic">
                    Ref: {id.slice(0, 12)} | Print date: {new Date().toLocaleDateString('vi-VN')}
                </div>
            </div>
        </div>
    )
}
