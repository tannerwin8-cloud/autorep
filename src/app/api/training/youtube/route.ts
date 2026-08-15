import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabaseServer';

const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY;
const SEARCH_QUERIES = [
    'Sany excavator maintenance training',
    'XCMG crane operation safety',
    'Howo Sinotruk engine repair guide',
    'Sany fault codes troubleshooting',
    'XCMG machine error code list',
    'Howo truck electronic system repair',
    'Sinotruk A7 maintenance manual'
];

const MOCK_COURSES = [
    {
        id: "yt-1",
        title: "Caterpillar 320 Next Gen Excavator Training",
        category: "Vận hành",
        level: "Kỹ thuật",
        duration: "18:45",
        lessons: 1,
        rating: 4.8,
        students: 2540,
        instructor: "Cat Landscaping",
        image: "https://images.unsplash.com/photo-1581094794329-c8112a89af12?q=80&w=600&auto=format&fit=crop",
        desc: "Hướng dẫn chi tiết vận hành máy xúc thế hệ mới của Caterpillar.",
        youtubeId: "dQw4w9WgXcQ",
        isVerified: true
    },
    {
        id: "yt-2",
        title: "Komatsu Dash 8 Wheel Loader Operation",
        category: "Vận hành",
        level: "Cơ bản",
        duration: "12:30",
        lessons: 1,
        rating: 4.7,
        students: 1200,
        instructor: "Komatsu Construction",
        image: "https://images.unsplash.com/photo-1581092160562-40aa08e78837?q=80&w=600&auto=format&fit=crop",
        desc: "Video hướng dẫn căn bản cho người mới bắt đầu vận hành máy xúc lật.",
        youtubeId: "vBuxNncQh6A",
        isVerified: true
    },
    {
        id: "yt-5",
        title: "How to Read Caterpillar Fault Codes",
        category: "Mã lỗi",
        level: "Nâng cao",
        duration: "14:20",
        lessons: 1,
        rating: 4.9,
        students: 1850,
        instructor: "Equipment Repairs",
        image: "https://images.unsplash.com/photo-1531297461136-82lw8e2d43e1?q=80&w=600&auto=format&fit=crop",
        desc: "Hướng dẫn đọc và giải mã các mã lỗi trên màn hình điều khiển máy Caterpillar.",
        youtubeId: "vBuxNncQh6A",
        isVerified: true
    }
];

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const customQuery = searchParams.get('query');

    let allCourses: any[] = [];
    let apiError = null;

    // 1. Lấy dữ liệu từ Supabase (Khóa học đã kiểm duyệt)
    try {
        const { data: dbCourses, error: dbError } = await supabaseServer
            .from('training_courses')
            .select('*')
            .order('created_at', { ascending: false });

        if (!dbError && dbCourses && dbCourses.length > 0) {
            allCourses = dbCourses.map(c => ({
                id: c.id,
                title: c.title,
                category: c.category,
                level: c.level,
                duration: c.duration,
                lessons: c.lessons,
                rating: c.rating,
                students: c.students,
                instructor: c.instructor,
                image: c.image_url,
                desc: c.description,
                youtubeId: c.youtube_id,
                isVerified: true
            }));
        } else {
            // Fallback sang dữ liệu Mock nếu DB trống hoặc lỗi
            allCourses = [...MOCK_COURSES];
        }
    } catch (e) {
        console.error("Database fetch error:", e);
        allCourses = [...MOCK_COURSES];
    }

    // 2. Lấy thêm dữ liệu từ YouTube nếu có API Key
    if (YOUTUBE_API_KEY) {
        try {
            const query = customQuery || SEARCH_QUERIES[Math.floor(Math.random() * SEARCH_QUERIES.length)];
            const response = await fetch(
                `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=6&q=${encodeURIComponent(query)}&type=video&key=${YOUTUBE_API_KEY}`
            );
            const data = await response.json();

            if (data.error) {
                apiError = data.error.message;
            } else if (data.items) {
                const youtubeCourses = data.items.map((item: any) => {
                    const title = item.snippet.title.toLowerCase();
                    let category = "Đào tạo Video";

                    if (title.includes('safe') || title.includes('an toàn')) category = "An toàn";
                    else if (title.includes('operat') || title.includes('vận hành')) category = "Vận hành";
                    else if (title.includes('maintain') || title.includes('bảo dưỡng') || title.includes('repair')) category = "Kỹ thuật";
                    else if (title.includes('code') || title.includes('lỗi') || title.includes('fault') || title.includes('diagnostic')) category = "Mã lỗi";

                    return {
                        id: item.id.videoId,
                        title: item.snippet.title,
                        category,
                        level: "Thực tế",
                        duration: "Video",
                        lessons: 1,
                        rating: (4.2 + Math.random() * 0.8).toFixed(1),
                        students: Math.floor(Math.random() * 5000) + 100,
                        instructor: item.snippet.channelTitle,
                        image: item.snippet.thumbnails.high?.url || item.snippet.thumbnails.default?.url,
                        desc: item.snippet.description,
                        youtubeId: item.id.videoId,
                        isVerified: false // Video thô từ YouTube chưa qua kiểm duyệt
                    };
                });

                // Trộn và loại bỏ trùng lặp YouTube ID
                const existingYoutubeIds = new Set(allCourses.map(c => c.youtubeId).filter(Boolean));
                const uniqueYoutubeCourses = youtubeCourses.filter((c: any) => !existingYoutubeIds.has(c.youtubeId));
                allCourses = [...allCourses, ...uniqueYoutubeCourses];
            }
        } catch (error: any) {
            apiError = error.message;
        }
    }

    return NextResponse.json({
        courses: allCourses,
        error: !YOUTUBE_API_KEY ? "MISSING_API_KEY" : apiError
    });
}
