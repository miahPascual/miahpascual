import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { HomeComponent } from './../../home/home.component';
import { ExamScheduleUploaderComponent } from '../../academic/exam-schedule/exam-schedule-uploader/exam-schedule-uploader.component';
import { ExamScheduleManagerComponent } from '../../academic/exam-schedule/schedulin-procedure/exam-schedule-manager/exam-schedule-manager.component';
import { HelloWorldComponent } from '../../hello-world/hello-world.component';
import { DatePickerComponent } from '../../academic/exam-schedule/schedulin-procedure/date-picker/date-picker.component';
import { RoomMappingComponent } from '../../academic/exam-schedule/schedulin-procedure/room-mapping/room-mapping.component';
import { ParentComponent } from '../../academic/exam-schedule/schedulin-procedure/parent/parent.component';
import { SchedulerComponent } from '../../academic/exam-schedule/schedulin-procedure/scheduler/scheduler.component';

const routes: Routes = [
  { path: 'home', component: HomeComponent, outlet: 'div' },
  { path: 'exam-schedule-uploader', component: ExamScheduleUploaderComponent, outlet: 'div' },
  { path: 'exam-schedule-manager', component: ExamScheduleManagerComponent, outlet: 'div' },
  { path: 'hello-world', component: HelloWorldComponent, outlet: 'div'},
  { path: 'date-picker', component: DatePickerComponent, outlet: 'div' },
  { path: 'room-mapping', component: RoomMappingComponent, outlet: 'div' },
  { path: 'parent', component: ParentComponent, outlet: 'div' },
    { path: 'scheduler', component: SchedulerComponent, outlet: 'div' }


];  

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class AfterLoginRouteModule { }
