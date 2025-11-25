import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup } from '@angular/forms';

@Component({
  selector: 'app-parent',
  templateUrl: './parent.component.html',
  styleUrls: ['./parent.component.scss']
})
export class ParentComponent implements OnInit {


  step1Form: FormGroup;
  step2Form: FormGroup;

  constructor(private fb: FormBuilder) { }

  ngOnInit() {
    this.step1Form = this.fb.group({
      term: [''],
      // add more controls if needed
    });
    this.step2Form = this.fb.group({
    setting1: [''],
    setting2: ['']
  });
  }

}
