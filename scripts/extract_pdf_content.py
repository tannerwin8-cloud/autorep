import os
import requests
import psycopg2
from io import BytesIO
import PyPDF2
from dotenv import load_dotenv

# Load environment variables robustly
current_dir = os.path.dirname(os.path.abspath(__file__))
env_path = os.path.join(current_dir, '..', '.env.local')
print(f"Loading env from: {env_path}")
load_dotenv(env_path)

DB_HOST = os.getenv("SUPABASE_DB_HOST", "db.qbchhbnjwmddcbnnoter.supabase.co")
DB_NAME = "postgres"
DB_USER = "postgres"
DB_PASS = os.getenv("SUPABASE_DB_PASSWORD") 

print(f"DEBUG: Read DB_PASS: {'*' * 5 if DB_PASS else 'None'}")

if not DB_PASS:
    print("❌ ERROR: SUPABASE_DB_PASSWORD is missing in .env.local")
    print(f"👉 Checked file at: {env_path}")
    exit(1)

DB_PORT = "5432"

def extract_text_from_pdf_url(url):
    try:
        print(f"Downloading: {url}...")
        response = requests.get(url, timeout=10)
        
        if response.status_code == 200:
            if 'application/pdf' not in response.headers.get('Content-Type', ''):
                print("Skipping: Not a direct PDF file.")
                return None

            with BytesIO(response.content) as f:
                reader = PyPDF2.PdfReader(f)
                text = ""
                # Read first 30 pages
                max_pages = min(len(reader.pages), 30)
                for i in range(max_pages):
                    page_text = reader.pages[i].extract_text()
                    if page_text:
                        text += page_text + "\n"
                return text
        else:
            print(f"Error: {response.status_code}")
            return None
    except Exception as e:
        print(f"Extraction failed: {e}")
        return None

def main():
    try:
        conn = psycopg2.connect(
            host=DB_HOST,
            database=DB_NAME,
            user=DB_USER,
            password=DB_PASS,
            port=DB_PORT
        )
        cur = conn.cursor()

        # Check table
        print("Checking database table...")
        cur.execute("SELECT id, title, url FROM training_documents WHERE content_text IS NULL AND is_web = false LIMIT 5")
        rows = cur.fetchall()
        
        print(f"Found {len(rows)} documents to process.")

        for row in rows:
            doc_id, title, url = row
            print(f"Processing: {title}")
            
            extracted_text = extract_text_from_pdf_url(url)
            
            if extracted_text:
                cur.execute(
                    "UPDATE training_documents SET content_text = %s WHERE id = %s",
                    (extracted_text, doc_id)
                )
                conn.commit()
                print("-> SAVED content to DB.")
            else:
                print("-> NO CONTENT extracted.")

        cur.close()
        conn.close()
        print("Done.")

    except psycopg2.errors.UndefinedTable:
        print("❌ ERROR: Table 'training_documents' does not exist.")
        print("👉 Solution: Run the SQL file 'database/create_documents_table.sql' in Supabase Dashboard.")
    except Exception as e:
        print("Database Connection Error:", e)

if __name__ == "__main__":
    main()
