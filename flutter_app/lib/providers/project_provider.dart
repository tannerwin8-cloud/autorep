import 'package:flutter/material.dart';
import '../services/firebase_service.dart';

class Project {
  final int id;
  final String name;

  Project({required this.id, required this.name});

  factory Project.fromJson(Map<String, dynamic> json) {
    return Project(
      id: json['id'] as int,
      name: json['name'] as String? ?? 'Dự án không tên',
    );
  }
}

class ProjectProvider extends ChangeNotifier {
  Project? _selectedProject;
  List<Project> _projects = [];
  bool _loading = false;

  Project? get selectedProject => _selectedProject;
  List<Project> get projects => _projects;
  bool get loading => _loading;

  Future<void> fetchProjects() async {
    try {
      _loading = true;
      notifyListeners();
      // Lấy danh sách dự án từ Firebase
      final data = await FirebaseService.getProjects();
      _projects = data.map((e) => Project.fromJson(e)).toList();
      if (_selectedProject == null && _projects.isNotEmpty) {
        _selectedProject = _projects.first;
      }
    } catch (e) {
      debugPrint('Error fetching projects from Firebase: $e');
    } finally {
      _loading = false;
      notifyListeners();
    }
  }

  void selectProject(Project? project) {
    _selectedProject = project;
    notifyListeners();
  }
}
