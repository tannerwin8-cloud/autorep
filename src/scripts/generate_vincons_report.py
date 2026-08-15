import os
import pandas as pd
from supabase import create_client, Client
from dotenv import load_dotenv
from openpyxl import Workbook
from openpyxl.styles import Font, Fill, Border, Side, Alignment, PatternFill
from datetime import datetime

# Load environment variables
load_dotenv('.env.local')

url: str = os.getenv("NEXT_PUBLIC_SUPABASE_URL")
key: str = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
supabase: Client = create_client(url, key)

def get_data():
    # Fetch all machines
    # We use a loop for large datasets
    all_machines = []
    page = 0
    limit = 1000
    while True:
        res = supabase.table("machines").select("*").range(page*limit, (page+1)*limit - 1).execute()
        if not res.data:
            break
        all_machines.extend(res.data)
        if len(res.data) < limit:
            break
        page += 1
    return all_machines

def generate_excel_report(output_path):
    machines = get_data()
    df = pd.DataFrame(machines)
    
    # Fill nulls
    df['project_name'] = df['project_name'].fillna('Chưa xác định')
    df['department'] = df['department'].fillna('(Không xác định)')
    
    # Define summary categories
    # Active
    df['is_active'] = df['status'] == 'active'
    # Broken/Maintenance
    df['is_broken'] = df['status'].isin(['broken', 'maintenance'])
    # Standby (Ready but not used)
    df['is_standby'] = df['status'] == 'standby'
    # Waiting for parts
    df['is_waiting_parts'] = df['description'].str.contains('vật tư|phụ tùng', na=False, case=False)
    
    # Grouping
    grouped = df.groupby(['project_name', 'department']).agg(
        total_qty=('id', 'count'),
        active_qty=('is_active', 'sum'),
        standby_qty=('is_standby', 'sum'),
        broken_qty=('is_broken', 'sum'),
        waiting_parts=('is_waiting_parts', 'sum')
    ).reset_index()
    
    # Create Workbook
    wb = Workbook()
    ws = wb.active
    ws.title = "Báo cáo Tình trạng"
    
    # --- STYLING ---
    title_font = Font(name='Arial', size=14, bold=True)
    header_font = Font(name='Arial', size=10, bold=True)
    header_fill = PatternFill(start_color="9BC2E6", end_color="9BC2E6", fill_type="solid")
    subtotal_fill = PatternFill(start_color="FFF2CC", end_color="FFF2CC", fill_type="solid")
    border = Border(left=Side(style='thin'), right=Side(style='thin'), top=Side(style='thin'), bottom=Side(style='thin'))
    center_align = Alignment(horizontal='center', vertical='center', wrap_text=True)
    
    # --- HEADER ---
    today_str = datetime.now().strftime("%d/%m/%Y")
    ws.merge_cells('A1:J1')
    ws['A1'] = f"BÁO CÁO TÌNH TRẠNG MMTB - NGÀY {today_str}"
    ws['A1'].font = title_font
    ws['A1'].alignment = center_align
    ws['A1'].fill = subtotal_fill
    
    headers = [
        "Dự án", "Bộ phận", "Tổng số TB", "Đang hoạt động", "Dự phòng/HC", 
        "Tổng hỏng", "Hỏng nhỏ", "Hỏng nặng", "Chờ vật tư", "Ghi chú"
    ]
    
    for col_num, header in enumerate(headers, 1):
        cell = ws.cell(row=2, column=col_num)
        cell.value = header
        cell.font = header_font
        cell.fill = header_fill
        cell.border = border
        cell.alignment = center_align

    # --- DATA ROWS ---
    current_row = 3
    current_project = None
    project_start_row = 3
    
    for idx, row in grouped.iterrows():
        # Handle Project Merging (Visual grouping)
        p_name = row['project_name']
        
        ws.cell(row=current_row, column=1).value = p_name
        ws.cell(row=current_row, column=2).value = row['department']
        ws.cell(row=current_row, column=3).value = row['total_qty']
        ws.cell(row=current_row, column=4).value = row['active_qty']
        ws.cell(row=current_row, column=5).value = row['standby_qty']
        ws.cell(row=current_row, column=6).value = row['broken_qty']
        ws.cell(row=current_row, column=7).value = 0 # Placeholder for minor
        ws.cell(row=current_row, column=8).value = row['broken_qty'] # Placeholder for major
        ws.cell(row=current_row, column=9).value = row['waiting_parts']
        ws.cell(row=current_row, column=10).value = ""
        
        # Apply borders/alignment
        for col_num in range(1, 11):
            cell = ws.cell(row=current_row, column=col_num)
            cell.border = border
            if col_num >= 3:
                cell.alignment = center_align
            
        current_row += 1
        
    # Set column widths
    ws.column_dimensions['A'].width = 30
    ws.column_dimensions['B'].width = 25
    for col in 'CDEFGHIJ':
        ws.column_dimensions[col].width = 12

    # Save
    wb.save(output_path)
    print(f"Report saved to: {output_path}")

if __name__ == "__main__":
    out = "D:/Vincons/Bao_cao_Tinh_trang_Tu_Dong.xlsx"
    generate_excel_report(out)
