import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { ChangeDetectorRef } from '@angular/core';
import { ApiService } from '../../../../api.service';
import { GlobalService } from '../../../../global.service';
import { MatDialog } from '@angular/material';
import { map } from 'rxjs/operators';
import Swal from 'sweetalert2';

interface Exam {
  code: string;
  version: string;
  subjectId: string;
  title: string;
  course: string;
  yearLevel: number;
  lec: number;
  oe: number;
  dept: string;
  instructor: string;
}

interface ScheduledExam {
  CODE: string;
  SUBJECT_ID: string;
  DESCRIPTIVE_TITLE: string;
  COURSE: string;
  YEAR_LEVEL: number;
  INSTRUCTOR: string;
  DEPT: string;
  OE: number;
  DAY: string;
  SLOT: string;
  ROOM: string;
}

interface ToastMessage {
  title: string;
  description: string;
  variant?: string;
}

interface SafeSlotOption {
  day: string;
  slot: string;
  availableRooms: string[];
}

@Component({
  selector: 'app-scheduler',
  templateUrl: './scheduler.component.html',
  styleUrls: ['./scheduler.component.scss']
})
export class SchedulerComponent implements OnInit {
  currentStep: 'import' | 'generate' | 'summary' | 'timetable' | 'coursegrid' = 'import';
  
  rawCodes: any[] = [];
  exams: Exam[] = [];
  rooms: string[] = [];
  generatedSchedule: ScheduledExam[] = [];
  examDates: string[] = [''];
  
  // NEW: Customizable number of days
  numberOfDays: number = 3;
  
  editingRow: number | null = null;
  editedExam: ScheduledExam | null = null;
  
  // NEW: Available slots and rooms during editing
  availableSlots: string[] = [];
  availableRooms: string[] = [];
  
  activeTerm: string = '';
  combinedOptions: { label: string, value: string }[] = [];
  termOptions = [
    { key: 1, value: '1st Term' },
    { key: 2, value: '2nd Term' },
    { key: 3, value: 'Summer' },
  ];
  
  isLoadingApi: boolean = false;
  
  timeSlots: string[] = [
    '7:30-9:00',
    '9:00-10:30',
    '10:30-12:00',
    '12:00-1:30',
    '1:30-3:00',
    '3:00-4:30',
    '4:30-6:00',
    '6:00-7:30'
  ];
  
  days: string[] = ['Day 1', 'Day 2', 'Day 3'];
  activeDay: string = 'Day 1';
  toast: ToastMessage | null = null;
  
  // NEW: Search filters
  searchQuery: string = '';
  selectedCourseFilter: string = '';
  selectedYearFilter: number | null = null;
  availableYearsForCourse: number[] = [];
  
  courseSummary: any[] = [];
  roomTimeData: any = { table: {}, rooms: [], days: [] };
  courseGridData: any = { grid: {}, courses: [], days: [] };

  movePopupVisible = false;
  moveExamData: any = null;
  safeSlots: SafeSlotOption[] = [];

  constructor(
    public api: ApiService, 
    public global: GlobalService, 
    private dialog: MatDialog,
    private cdr: ChangeDetectorRef,
    private http: HttpClient, 
    private cd: ChangeDetectorRef
  ) {}

  isEmptyCell(day: string, course: string, slot: string, year: number): boolean {
  if (!this.courseGridData || !this.courseGridData.grid) return true;
  if (!this.courseGridData.grid[day]) return true;
  if (!this.courseGridData.grid[day][course]) return true;

  const cell = this.courseGridData.grid[day][course][slot];
  if (!cell || cell.length === 0) return true;

  return !cell.some(e => e.yearLevel === year);
}


  ngOnInit() {
    this.updateDaysArray();
    this.activeDay = this.days[0];
    this.roomTimeData.days = [...this.days];
    this.courseGridData.days = [...this.days];
    this.courseGridData.courses = [];
    
    this.combineYearTerm();
    
    if (this.hasSavedData()) {
      this.showRestorePrompt();
    }
  }

  // NEW: Update days array based on numberOfDays
  updateDaysArray() {
    this.days = [];
    for (let i = 1; i <= this.numberOfDays; i++) {
      this.days.push(`Day ${i}`);
    }
    
    // Update exam dates array
    this.examDates = new Array(this.numberOfDays).fill('');
    
    this.activeDay = this.days[0];
    this.roomTimeData.days = [...this.days];
    this.courseGridData.days = [...this.days];
  }

  // NEW: Handle number of days change
  onNumberOfDaysChange() {
    if (this.numberOfDays < 1) this.numberOfDays = 1;
    if (this.numberOfDays > 5) this.numberOfDays = 5;
    
    this.updateDaysArray();
  }

  // NEW: Get filtered schedule based on search
  get filteredSchedule(): ScheduledExam[] {
    let filtered = [...this.generatedSchedule];
    
    if (this.searchQuery.trim()) {
      const query = this.searchQuery.toLowerCase();
      filtered = filtered.filter(exam => 
        exam.CODE.toLowerCase().includes(query) ||
        exam.SUBJECT_ID.toLowerCase().includes(query) ||
        exam.DESCRIPTIVE_TITLE.toLowerCase().includes(query) ||
        exam.COURSE.toLowerCase().includes(query) ||
        exam.INSTRUCTOR.toLowerCase().includes(query)
      );
    }
    
    return filtered;
  }

  // NEW: Get filtered course summary
  get filteredCourseSummary(): any[] {
    let filtered = [...this.courseSummary];
    
    if (this.selectedCourseFilter) {
      filtered = filtered.filter(c => c.course === this.selectedCourseFilter);
      
      if (this.selectedYearFilter !== null) {
        filtered = filtered.map(c => ({
          ...c,
          yearLevelGroups: c.yearLevelGroups.filter((yg: any) => yg.yearLevel === this.selectedYearFilter)
        })).filter((c: any) => c.yearLevelGroups.length > 0);
      }
    }
    
    if (this.searchQuery.trim()) {
      const query = this.searchQuery.toLowerCase();
      filtered = filtered.map(c => ({
        ...c,
        yearLevelGroups: c.yearLevelGroups.map((yg: any) => ({
          ...yg,
          groups: yg.groups.map((g: any) => ({
            ...g,
            exams: g.exams.filter((e: any) => 
              e.SUBJECT_ID.toLowerCase().includes(query) ||
              e.DESCRIPTIVE_TITLE.toLowerCase().includes(query) ||
              e.CODE.toLowerCase().includes(query) ||
              e.INSTRUCTOR.toLowerCase().includes(query)
            )
          })).filter((g: any) => g.exams.length > 0)
        })).filter((yg: any) => yg.groups.length > 0)
      })).filter((c: any) => c.yearLevelGroups.length > 0);
    }
    
    return filtered;
  }

  // NEW: Get unique courses for filter
  get uniqueCourses(): string[] {
    return Array.from(new Set(this.generatedSchedule.map(e => e.COURSE))).sort();
  }

  // NEW: Update available years when course is selected
  onCourseFilterChange() {
    if (this.selectedCourseFilter) {
      const yearsSet = new Set(
        this.generatedSchedule
          .filter(e => e.COURSE === this.selectedCourseFilter)
          .map(e => e.YEAR_LEVEL)
      );
      this.availableYearsForCourse = Array.from(yearsSet).sort();
    } else {
      this.availableYearsForCourse = [];
      this.selectedYearFilter = null;
    }
  }

  // NEW: Clear filters
  clearFilters() {
    this.searchQuery = '';
    this.selectedCourseFilter = '';
    this.selectedYearFilter = null;
    this.availableYearsForCourse = [];
  }

  combineYearTerm() {
    const currentYear = new Date().getFullYear();
    for (let y = currentYear - 1; y <= currentYear + 1; y++) {
      const nextYear = y + 1;
      for (const t of this.termOptions) {
        const label = `${t.value} ${y}-${nextYear}`;
        const value = `${y}${nextYear.toString().slice(-2)}${t.key}`;
        this.combinedOptions.push({ label, value });
      }
    }
  }

  loadExamData() {
    if (!this.activeTerm) {
      this.global.swalAlertError('Please select a term/year first');
      return;
    }

    this.loadSwal();
    
    this.api.getCodeSummaryReport(this.activeTerm)
      .map((response: any) => response.json())
      .subscribe(
        res => {
          this.rawCodes = res.data;
          Swal.close();

          const parsedExams: Exam[] = this.rawCodes.map((obj: any) => ({
            code: obj.codeNo || '',
            version: obj.version || '',
            subjectId: obj.subjectId || '',
            title: obj.subjectTitle || '',
            course: (obj.course || '').trim(),
            yearLevel: obj.yearLevel !== undefined && obj.yearLevel !== null ? obj.yearLevel : 1,
            lec: parseInt(obj.lecUnits || 3),
            oe: parseInt(obj.labUnits || 0),
            dept: obj.dept || '',
            instructor: obj.instructor || ''
          }));

          this.exams = parsedExams;
          this.rooms = this.getUniqueRooms(res.data);
          
          if (this.rooms.length === 0) {
            this.rooms = ['A', 'C', 'K', 'L', 'M', 'N'];
          }
          
          this.showToast('Success', `${parsedExams.length} exams loaded from API`);
        },
        err => {
          Swal.close();
          this.global.swalAlertError(err);
        }
      );
  }

  getUniqueRooms(data: any[]): string[] {
    const roomSet = new Set<string>();
    data.forEach(item => {
      if (item.roomNumber || item.ROOM_NUMBER || item.ROOM) {
        const room = item.roomNumber || item.ROOM_NUMBER || item.ROOM;
        roomSet.add(room);
      }
    });
    return Array.from(roomSet).sort();
  }

  loadSwal() {
    Swal.fire({
      title: 'Loading',
      text: 'Fetching exam data...',
      allowOutsideClick: false,
      allowEscapeKey: false,
      onOpen: function () {
        Swal.showLoading();
      }
    });
  }

  showToast(title: string, description: string, variant: string = 'success') {
    this.toast = { title, description, variant };
    setTimeout(() => {
      this.toast = null;
    }, 3000);
  }

  areSlotConsecutive(slot1: string, slot2: string): boolean {
    const idx1 = this.timeSlots.indexOf(slot1);
    const idx2 = this.timeSlots.indexOf(slot2);
    return Math.abs(idx1 - idx2) === 1;
  }

  hasConsecutiveExamsInSlot(course: string, day: string, proposedSlot: string, excludeSubjectId?: string): boolean {
    const courseExamsOnDay = this.generatedSchedule.filter(
      e => e.COURSE.toUpperCase().trim() === course.toUpperCase().trim() && 
           e.DAY === day &&
           (!excludeSubjectId || e.SUBJECT_ID !== excludeSubjectId)
    );

    for (const exam of courseExamsOnDay) {
      if (this.areSlotConsecutive(exam.SLOT, proposedSlot)) {
        return true;
      }
    }
    return false;
  }

  assignRoomByDepartment(exam: Exam, usedRoomsSet: Set<string>, roomsList: string[]): string | null {
    const dept = exam.dept ? exam.dept.toUpperCase() : '';
    const course = exam.course ? exam.course.toUpperCase() : '';

    let preferredPrefixes: string[] = [];

    if (dept === 'SABH' || dept === 'SECAP') {
      preferredPrefixes = ['A'];
    } else if (course.startsWith('BSA')) {
      preferredPrefixes = ['C', 'K'];
    } else if (dept === 'SACE') {
      preferredPrefixes = ['N', 'K'];
    } else if (dept === 'SHAS') {
      preferredPrefixes = ['M', 'L'];
    }

    let availableRoom = roomsList.find(r =>
      preferredPrefixes.some(prefix => r.startsWith(prefix)) &&
      !usedRoomsSet.has(r)
    );

    if (!availableRoom) {
      availableRoom = roomsList.find(r => !usedRoomsSet.has(r));
    }

    return availableRoom || null;
  }

  generateExamSchedule() {
    if (this.exams.length === 0) {
      this.showToast('Error', 'Please import exams first', 'destructive');
      return;
    }

    const roomsList = this.rooms.length > 0 ? this.rooms.sort() : ['A', 'C', 'K', 'L', 'M', 'N'];
    const schedule: ScheduledExam[] = [];

    const courseGroups: { [course: string]: Exam[] } = {};
    this.exams.forEach(exam => {
      const course = exam.course.toUpperCase().trim();
      if (!courseGroups[course]) courseGroups[course] = [];
      courseGroups[course].push(exam);
    });

    const usedRoomsBySlot: { [key: string]: Set<string> } = {};
    const courseLastSlot: { [course: string]: number } = {};
    const subjectIdSlot: { [subjectId: string]: { day: string; slots: string[]; room: string } } = {};
    const sameExamDay: { [key: string]: string } = {};

    let slotIndex = 0;

    for (const course of Object.keys(courseGroups)) {
      const courseExams = courseGroups[course];
      const totalExams = courseExams.length;

      let allowedDays: string[] = [];
      const examsPerDay = Math.ceil(totalExams / this.numberOfDays);
      
      if (totalExams <= examsPerDay) {
        allowedDays = [this.days[0]];
      } else if (totalExams <= examsPerDay * 2) {
        allowedDays = this.days.slice(0, 2);
      } else {
        allowedDays = [...this.days];
      }

      let dayIndex = 0;

      for (const exam of courseExams) {
        const subjectId = exam.subjectId ? exam.subjectId.toUpperCase().trim() : '';
        const title = exam.title ? exam.title.toUpperCase().trim() : '';
        const examKey = `${course}_${title}`;
        
        const totalUnits = exam.lec + exam.oe;
        const slotsNeeded = totalUnits >= 5 ? 2 : 1;

        let day = '';
        let slots: string[] = [];
        let assignedRoom = '';

        // NEW: Check if this subject already has assigned slots (for 5-6 unit courses)
        if (subjectIdSlot[subjectId]) {
          day = subjectIdSlot[subjectId].day;
          slots = subjectIdSlot[subjectId].slots;
          assignedRoom = subjectIdSlot[subjectId].room;
        } else {
          if (sameExamDay[examKey]) {
            day = sameExamDay[examKey];
          } else {
            day = allowedDays[dayIndex % allowedDays.length];
            sameExamDay[examKey] = day;
            dayIndex++;
          }

          if (subjectId.includes('CFED')) {
            const allowedSlots = this.timeSlots.filter(t => !t.startsWith('7:30'));
            for (let i = 0; i < slotsNeeded; i++) {
              slots.push(allowedSlots[(slotIndex + i) % allowedSlots.length]);
            }
            slotIndex += slotsNeeded;
          } else {
            let attempts = 0;
            while (slots.length < slotsNeeded) {
              const slot = this.timeSlots[slotIndex % this.timeSlots.length];
              slotIndex++;
              attempts++;
              if (attempts > this.timeSlots.length * 3) {
                slots.push(slot);
              } else if (
                courseLastSlot[course] === undefined ||
                Math.abs(this.timeSlots.indexOf(slot) - courseLastSlot[course]) > 1
              ) {
                slots.push(slot);
              }
            }
          }

          // NEW: Assign same room for all slots of this subject
          const firstSlotKey = `${day}|${slots[0]}`;
          if (!usedRoomsBySlot[firstSlotKey]) usedRoomsBySlot[firstSlotKey] = new Set<string>();
          
          assignedRoom = this.assignRoomByDepartment(exam, usedRoomsBySlot[firstSlotKey], roomsList) || '';
          
          if (assignedRoom) {
            // Mark room as used for all slots of this subject
            slots.forEach(slot => {
              const slotKey = `${day}|${slot}`;
              if (!usedRoomsBySlot[slotKey]) usedRoomsBySlot[slotKey] = new Set<string>();
              usedRoomsBySlot[slotKey].add(assignedRoom);
            });
            
            subjectIdSlot[subjectId] = { day, slots, room: assignedRoom };
          }
        }

        courseLastSlot[course] = this.timeSlots.indexOf(slots[slots.length - 1]);

        // Add schedule entries with same room
        slots.forEach(slot => {
          schedule.push({
            CODE: exam.code,
            SUBJECT_ID: exam.subjectId,
            DESCRIPTIVE_TITLE: exam.title,
            COURSE: exam.course,
            YEAR_LEVEL: exam.yearLevel,
            INSTRUCTOR: exam.instructor,
            DEPT: exam.dept,
            OE: exam.oe,
            DAY: day,
            SLOT: slot,
            ROOM: assignedRoom
          });
        });
      }
    }

    this.generatedSchedule = schedule;
    this.currentStep = 'generate';
    this.showToast('Schedule Generated', `${schedule.length} exams scheduled successfully`);
  }

  downloadScheduleCSV() {
    if (this.generatedSchedule.length === 0) return;

    const headers = ['Code', 'Subject ID', 'Title', 'Course', 'Year Level', 'Instructor', 'Dept', 'Day', 'Time', 'Room'];
    const rows = this.generatedSchedule.map(item => [
      item.CODE, item.SUBJECT_ID, item.DESCRIPTIVE_TITLE, item.COURSE,
      item.YEAR_LEVEL, item.INSTRUCTOR, item.DEPT, item.DAY, item.SLOT, item.ROOM
    ]);

    let csv = headers.join(',') + '\n';
    rows.forEach(row => {
      csv += row.join(',') + '\n';
    });

    const blob = new Blob([csv], { type: 'text/csv' });
    saveAs(blob, 'exam_schedule.csv');
  }

  generateCourseSummaryData() {
    const summaryMap: { [course: string]: ScheduledExam[] } = {};
    this.generatedSchedule.forEach(exam => {
      if (!summaryMap[exam.COURSE]) summaryMap[exam.COURSE] = [];
      summaryMap[exam.COURSE].push(exam);
    });

    const sorted = Object.keys(summaryMap).sort();
    this.courseSummary = sorted.map(course => {
      const courseExams = summaryMap[course].sort((a, b) => {
        if (a.YEAR_LEVEL !== b.YEAR_LEVEL) return a.YEAR_LEVEL - b.YEAR_LEVEL;
        if (a.DAY !== b.DAY) return a.DAY.localeCompare(b.DAY);
        return a.SLOT.localeCompare(b.SLOT);
      });

      const yearLevelGroups: { [yearLevel: number]: any[] } = {};
      
      courseExams.forEach(exam => {
        const yearLevel = exam.YEAR_LEVEL || 1;
        if (!yearLevelGroups[yearLevel]) {
          yearLevelGroups[yearLevel] = [];
        }
        
        let group = yearLevelGroups[yearLevel].find(g => 
          g.day === exam.DAY && g.slot === exam.SLOT
        );
        
        if (!group) {
          group = { day: exam.DAY, slot: exam.SLOT, exams: [] };
          yearLevelGroups[yearLevel].push(group);
        }
        
        group.exams.push(exam);
      });

      const yearLevelGroupsArray = Object.keys(yearLevelGroups)
        .map(Number)
        .sort((a, b) => a - b)
        .map(yearLevel => ({
          yearLevel,
          groups: yearLevelGroups[yearLevel]
        }));

      return { course, yearLevelGroups: yearLevelGroupsArray };
    });
  }

  viewCourseSummary() {
    this.generateCourseSummaryData();
    this.currentStep = 'summary';
  }

  generateRoomTimeTableData() {
    const uniqueRooms = Array.from(new Set(this.generatedSchedule.map(e => e.ROOM))).sort();
    const uniqueDays = Array.from(new Set(this.generatedSchedule.map(e => e.DAY)));

    const table: any = {};
    uniqueDays.forEach(day => {
      table[day] = {};
      uniqueRooms.forEach(room => {
        table[day][room] = {};
        this.timeSlots.forEach(slot => {
          table[day][room][slot] = null;
        });
      });
    });

    this.generatedSchedule.forEach(exam => {
      table[exam.DAY][exam.ROOM][exam.SLOT] = {
        code: exam.CODE,
        course: exam.COURSE,
        yearLevel: exam.YEAR_LEVEL || 1,
        dept: exam.DEPT,
        title: exam.DESCRIPTIVE_TITLE
      };
    });

    this.roomTimeData = { table, rooms: uniqueRooms, days: uniqueDays };
    this.activeDay = uniqueDays[0] || 'Day 1';
  }

  viewRoomTimeTable() {
    this.generateRoomTimeTableData();
    this.currentStep = 'timetable';
  }

  generateCourseGridData() {
    const uniqueCourses = Array.from(new Set(this.generatedSchedule.map(e => e.COURSE))).sort();
    const uniqueDays = Array.from(new Set(this.generatedSchedule.map(e => e.DAY)));

    const grid: any = {};
    uniqueDays.forEach(day => {
      grid[day] = {};
      uniqueCourses.forEach(course => {
        grid[day][course] = {};
        this.timeSlots.forEach(slot => {
          grid[day][course][slot] = [];
        });
      });
    });

    this.generatedSchedule.forEach(exam => {
      if (!grid[exam.DAY][exam.COURSE][exam.SLOT]) {
        grid[exam.DAY][exam.COURSE][exam.SLOT] = [];
      }
      grid[exam.DAY][exam.COURSE][exam.SLOT].push({
        subjectId: exam.SUBJECT_ID,
        title: exam.DESCRIPTIVE_TITLE,
        code: exam.CODE,
        room: exam.ROOM,
        dept: exam.DEPT,
        yearLevel: exam.YEAR_LEVEL || 1
      });
    });

    uniqueDays.forEach(day => {
      uniqueCourses.forEach(course => {
        this.timeSlots.forEach(slot => {
          if (grid[day][course][slot].length > 0) {
            grid[day][course][slot].sort((a: any, b: any) => a.yearLevel - b.yearLevel);
          }
        });
      });
    });

    this.courseGridData = { grid, courses: uniqueCourses, days: uniqueDays };
  }

  viewCourseGrid() {
    this.generateCourseGridData();
    this.currentStep = 'coursegrid';
  }

  getDeptColor(dept: string): string {
    const colors: { [key: string]: string } = {
      'SACE': '#ef4444',
      'SABH': '#facc15',
      'SECAP': '#3b82f6',
      'SHAS': '#22c55e'
    };
    return dept ? colors[dept.toUpperCase()] || '#6b7280' : '#6b7280';
  }

  // NEW: Get department gradient for enhanced cards
  getDeptGradient(dept: string): string {
    const gradients: { [key: string]: string } = {
      'SACE': 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
      'SABH': 'linear-gradient(135deg, #facc15 0%, #eab308 100%)',
      'SECAP': 'linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)',
      'SHAS': 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)'
    };
    return dept ? gradients[dept.toUpperCase()] || 'linear-gradient(135deg, #6b7280 0%, #4b5563 100%)' : 'linear-gradient(135deg, #6b7280 0%, #4b5563 100%)';
  }

  // NEW: Enhanced edit functionality
  startEdit(index: number) {
    this.editingRow = index;
    this.editedExam = { ...this.generatedSchedule[index] };
    this.availableSlots = [];
    this.availableRooms = [];
  }

  // NEW: Update available slots when day changes
  onEditDayChange() {
    if (!this.editedExam) return;
    
    const course = this.editedExam.COURSE;
    const day = this.editedExam.DAY;
    const subjectId = this.editedExam.SUBJECT_ID;
    
    // Find all slots where this course doesn't have conflicting exams
    this.availableSlots = this.timeSlots.filter(slot => {
      const hasConflict = this.generatedSchedule.some(e => 
        e.DAY === day && 
        e.SLOT === slot && 
        e.COURSE === course &&
        e.SUBJECT_ID !== subjectId
      );
      return !hasConflict;
    });
    
    // Reset slot and room
    this.editedExam.SLOT = '';
    this.editedExam.ROOM = '';
    this.availableRooms = [];
  }

  // NEW: Update available rooms when slot changes
  onEditSlotChange() {
    if (!this.editedExam || !this.editedExam.DAY || !this.editedExam.SLOT) return;
    
    const day = this.editedExam.DAY;
    const slot = this.editedExam.SLOT;
    const subjectId = this.editedExam.SUBJECT_ID;
    
    // Find rooms not used in this day/slot (excluding current exam's room)
    const usedRooms = this.generatedSchedule
      .filter(e => e.DAY === day && e.SLOT === slot && e.SUBJECT_ID !== subjectId)
      .map(e => e.ROOM);
    
    this.availableRooms = this.rooms.filter(r => !usedRooms.includes(r));
    
    // Reset room
    this.editedExam.ROOM = '';
  }

  cancelEdit() {
    this.editingRow = null;
    this.editedExam = null;
    this.availableSlots = [];
    this.availableRooms = [];
  }

  saveEdit() {
    if (this.editingRow !== null && this.editedExam) {
      // Validate that all fields are filled
      if (!this.editedExam.DAY || !this.editedExam.SLOT || !this.editedExam.ROOM) {
        this.showToast('Error', 'Please select day, time slot, and room', 'destructive');
        return;
      }
      
      this.generatedSchedule[this.editingRow] = this.editedExam;
      this.editingRow = null;
      this.editedExam = null;
      this.availableSlots = [];
      this.availableRooms = [];
      this.showToast('Saved', 'Exam updated successfully');
    }
  }

  updateEditField(field: keyof ScheduledExam, value: any) {
    if (this.editedExam) {
      (this.editedExam as any)[field] = value;
    }
  }

  goToStep(step: 'import' | 'generate' | 'summary' | 'timetable' | 'coursegrid') {
    this.currentStep = step;
  }

  // NEW: Get day number from day string
  getDayNumber(day: string): number {
    const match = day.match(/\d+/);
    return match ? parseInt(match[0]) : 0;
  }

  findSafeSlots(title: string, currentDay: string, currentSlot: string): any[] {
    const safeSlots: { day: string; slot: string }[] = [];
    
    const affectedExams = this.generatedSchedule.filter(e => 
      e.DESCRIPTIVE_TITLE.toUpperCase() === title.toUpperCase()
    );
    
    const affectedCourses = new Set(affectedExams.map(e => e.COURSE));

    this.days.forEach(day => {
      this.timeSlots.forEach(slot => {
        if (day === currentDay && slot === currentSlot) return;

        let hasConflict = false;
        affectedCourses.forEach(course => {
          const examsInSlot = this.generatedSchedule.filter(e => 
            e.DAY === day && e.SLOT === slot && e.COURSE === course
          );
          if (examsInSlot.length > 0) hasConflict = true;
        });

        if (!hasConflict) {
          safeSlots.push({ day, slot });
        }
      });
    });

    return safeSlots;
  }

  updateExamByTitle(title: string, newDay: string, newSlot: string) {
    this.generatedSchedule = this.generatedSchedule.map(exam => {
      if (exam.DESCRIPTIVE_TITLE.toUpperCase() === title.toUpperCase()) {
        return { ...exam, DAY: newDay, SLOT: newSlot };
      }
      return exam;
    });
    
    if (this.currentStep === 'coursegrid') {
      this.generateCourseGridData();
    }
    
    this.showToast('Updated', `All exams with title "${title}" moved to ${newDay} ${newSlot}`);
  }

  removeExamByTitle(title: string) {
    if (confirm(`Remove all exams with title "${title}"?`)) {
      this.generatedSchedule = this.generatedSchedule.filter(
        exam => exam.DESCRIPTIVE_TITLE.toUpperCase() !== title.toUpperCase()
      );
      
      if (this.currentStep === 'coursegrid') {
        this.generateCourseGridData();
      }
      
      this.showToast('Removed', `All exams with title "${title}" removed`);
    }
  }

  findSafeSlotsForGroup(group: ScheduledExam[]): SafeSlotOption[] {
    const safe: SafeSlotOption[] = [];
    const roomsList = this.rooms.length > 0 ? this.rooms : ['A', 'C', 'K', 'L', 'M', 'N'];

    for (let day of this.days) {
      for (let slot of this.timeSlots) {
        let safeForAll = true;

        for (let exam of group) {
          if (!this.isSlotSafeForExam(exam, day, slot)) {
            safeForAll = false;
            break;
          }
        }

        if (safeForAll) {
          const usedRooms = new Set(
            this.generatedSchedule
              .filter(e => e.DAY === day && e.SLOT === slot && !group.includes(e))
              .map(e => e.ROOM)
          );

          group.forEach(e => usedRooms.delete(e.ROOM));

          const availableRooms = roomsList.filter(r => !usedRooms.has(r));
          if (availableRooms.length >= group.length) {
            safe.push({ day, slot, availableRooms: availableRooms.slice(0, group.length) });
          }
        }
      }
    }

    return safe;
  }

  isSlotSafeForExam(exam: ScheduledExam, day: string, slot: string) {
    return !this.generatedSchedule.some(e =>
      e.DAY === day &&
      e.SLOT === slot &&
      e.COURSE === exam.COURSE &&
      e.SUBJECT_ID !== exam.SUBJECT_ID
    );
  }

  showMoveOptions(exam: ScheduledExam, day: string, slot: string) {
    if (!exam) {
      this.showToast('Error', 'Exam not found', 'destructive');
      return;
    }

    const group = this.generatedSchedule.filter(e => {
      const eSub = e.SUBJECT_ID ? e.SUBJECT_ID.toUpperCase().trim() : '';
      const examSub = exam.SUBJECT_ID ? exam.SUBJECT_ID.toUpperCase().trim() : '';
      return eSub === examSub;
    });

    this.moveExamData = { examRef: exam, groupExams: group };
    this.safeSlots = this.findSafeSlotsForGroup(group);

    this.movePopupVisible = true;
    this.cd.detectChanges();
  }

  closeMovePopup() {
    this.movePopupVisible = false;
  }

  applyMove(newDay: string, newSlot: string) {
    if (!this.moveExamData || !this.moveExamData.groupExams || this.moveExamData.groupExams.length === 0) {
      this.showToast('Error', 'No exams selected to move', 'destructive');
      return;
    }

    const group = this.moveExamData.groupExams;

    for (let exam of group) {
      exam.DAY = newDay;
      exam.SLOT = newSlot;

      const occupiedRooms = this.generatedSchedule
        .filter(e => e.DAY === newDay && e.SLOT === newSlot && e !== exam)
        .map(e => e.ROOM);

      const availableRoom = this.rooms.find(r => !occupiedRooms.includes(r));
      if (availableRoom) {
        exam.ROOM = availableRoom;
      }
    }

    if (this.currentStep === 'coursegrid') {
      this.generateCourseGridData();
    }

    this.movePopupVisible = false;
    this.showToast('Updated', `${group.length} exams moved to ${newDay} ${newSlot}`);
  }

  getFullExam(gridExam: any, day: string, slot: string): ScheduledExam | undefined {
    return this.generatedSchedule.find(e =>
      e.CODE === gridExam.code &&
      e.DAY === day &&
      e.SLOT === slot
    );
  }

  hasSavedData(): boolean {
    return !!localStorage.getItem('examScheduleData');
  }

  showRestorePrompt() {
    Swal.fire({
      title: 'Restore Previous Schedule?',
      text: 'We found a saved schedule. Would you like to restore it?',
      type: 'question',
      showCancelButton: true,
      confirmButtonText: 'Yes, restore it',
      cancelButtonText: 'Start fresh'
    }).then((result) => {
      if (result.value) {
        this.loadFromLocalStorage();
      }
    });
  }

  saveToLocalStorage() {
    const dataToSave = {
      activeTerm: this.activeTerm,
      exams: this.exams,
      rooms: this.rooms,
      generatedSchedule: this.generatedSchedule,
      examDates: this.examDates,
      numberOfDays: this.numberOfDays,
      currentStep: this.currentStep
    };
    localStorage.setItem('examScheduleData', JSON.stringify(dataToSave));
    this.global.swalSuccess("Schedule saved to local storage!");
  }

  loadFromLocalStorage() {
    const saved = localStorage.getItem('examScheduleData');
    if (!saved) {
      this.global.swalAlertError("No saved schedule found.");
      return;
    }

    try {
      const parsed = JSON.parse(saved);
      this.activeTerm = parsed.activeTerm || '';
      this.exams = parsed.exams || [];
      this.rooms = parsed.rooms || [];
      this.generatedSchedule = parsed.generatedSchedule || [];
      this.examDates = parsed.examDates || [''];
      this.numberOfDays = parsed.numberOfDays || 3;
      this.currentStep = parsed.currentStep || 'import';

      this.updateDaysArray();
      this.cdr.markForCheck();
      this.global.swalSuccess("Schedule loaded successfully!");
    } catch (err) {
      console.error("Error loading saved schedule:", err);
      this.global.swalAlertError("Failed to load saved schedule.");
    }
  }

  hasExamsForYear(course: string, year: number, day: string): boolean {
    if (!this.courseGridData.grid || !this.courseGridData.grid[day] || !this.courseGridData.grid[day][course]) {
      return false;
    }

    const slots = this.courseGridData.grid[day][course];
    for (let slot in slots) {
      if (slots[slot].some((exam: any) => exam.yearLevel === year)) {
        return true;
      }
    }
    return false;
  }

  

}