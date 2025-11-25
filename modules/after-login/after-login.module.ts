import { NgModule, CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { AfterLoginRouteModule } from './after-login-route.module';
import { MaterialModule } from './../../material.module';
import { CommonModule } from '@angular/common';
import { HomeComponent } from './../../home/home.component';
import { NgxPaginationModule } from 'ngx-pagination';
import { MatChipsModule } from '@angular/material/chips';
import { ImageCropperModule } from 'ngx-image-cropper';
import { MatBadgeModule } from '@angular/material';
import { CustomNumberPipe } from './../../pipes/custom-number.pipe';
import { PopupComponent } from '../../pop-up/popup/popup.component';
import { ExamScheduleUploaderComponent } from '../../academic/exam-schedule/exam-schedule-uploader/exam-schedule-uploader.component';
import { ExamScheduleManagerComponent } from '../../academic/exam-schedule/schedulin-procedure/exam-schedule-manager/exam-schedule-manager.component';
import { HelloWorldComponent } from '../../hello-world/hello-world.component';
import { DatePickerComponent } from '../../academic/exam-schedule/schedulin-procedure/date-picker/date-picker.component';
import { RoomMappingComponent } from '../../academic/exam-schedule/schedulin-procedure/room-mapping/room-mapping.component';
import { DateSelectionComponent } from '../../academic/exam-schedule/schedulin-procedure/date-selection/date-selection.component';
import { ParentComponent } from '../../academic/exam-schedule/schedulin-procedure/parent/parent.component';
import { SchedulerComponent } from '../../academic/exam-schedule/schedulin-procedure/scheduler/scheduler.component';

@NgModule({
  imports: [
    CommonModule,
    AfterLoginRouteModule,
    MaterialModule,
    NgxPaginationModule,
    MatChipsModule,
    ImageCropperModule,
    MatBadgeModule,
  ],
  declarations: [    
    HomeComponent,    
    CustomNumberPipe,
    PopupComponent,
    ExamScheduleUploaderComponent,
    ExamScheduleManagerComponent,
    HelloWorldComponent,
    DatePickerComponent,
    RoomMappingComponent,
    DateSelectionComponent,
    ParentComponent,
    SchedulerComponent
  ],
  entryComponents: [
  ],
  schemas: [CUSTOM_ELEMENTS_SCHEMA]
})
export class AfterLoginModule { }
