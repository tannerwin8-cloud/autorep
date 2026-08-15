import 'package:cloud_firestore/cloud_firestore.dart';

class FirebaseService {
  static final FirebaseFirestore _db = FirebaseFirestore.instance;

  // Lấy danh sách máy móc
  static Future<List<Map<String, dynamic>>> getMachines() async {
    try {
      final snapshot = await _db.collection('machines').get();
      return snapshot.docs.map((doc) {
        final data = doc.data();
        // Firestore doc.id có thể khác với id trong data nếu data đã có sẵn id từ Supabase
        // Nhưng chúng ta ưu tiên dùng id từ data nếu có để đồng bộ logic cũ
        return data;
      }).toList();
    } catch (e) {
      print('Lỗi lấy máy móc từ Firestore: $e');
      return [];
    }
  }

  // Lấy danh sách dự án
  static Future<List<Map<String, dynamic>>> getProjects() async {
    try {
      final snapshot = await _db.collection('projects').get();
      return snapshot.docs.map((doc) => doc.data()).toList();
    } catch (e) {
      print('Lỗi lấy dự án từ Firestore: $e');
      return [];
    }
  }
}
