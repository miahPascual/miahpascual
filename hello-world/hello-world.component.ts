import { Component, OnInit } from '@angular/core';
import { ApiService } from './../api.service';
import { GlobalService } from './../global.service';
import { map } from 'rxjs/operators';

@Component({
  selector: 'app-hello-world',
  templateUrl: './hello-world.component.html',
  styleUrls: ['./hello-world.component.scss']
})
export class HelloWorldComponent implements OnInit {

  // selectedProvince = ''
  // selectedTownCity = ''
  // selectedBaranguy = ''

  // provinces
  // townsCities
  // baranguys

  // fullAddress = ''

  // // codes: any[] = [];
  // // schoolYears ;

  constructor(
    public api: ApiService,
    public global: GlobalService
  ) { }   


  ngOnInit() {
    //this.getProvinces()
    // this.getTownCities(this.provinces)
    // this.getBaranguys(thi,this.//townsCities)
  }

  //     getProvinces(){
  //     this.api.getProvinces()
  //         .map(response => response.json())
  //         .subscribe(res => {
  //           this.provinces = res;
  //           this.updateAddress()
  //           // console.log(this.provinces);
  //         },Error=>{
  //           this.global.swalAlertError(Error);
  //         });
  //       }
  //     getTownCities(p){
  //       this.selectedProvince = p
  //       // console.log(this.selectedProvince)
  //       this.api.getTownCities(p)
  //         .map(response => response.json())
  //         .subscribe(res => {
  //           this.townsCities = res;
  //           //  console.log(this.townsCities);
  //           this.updateAddress()
  //         },Error=>{
  //           this.global.swalAlertError(Error);
  //         });
  //     }
  //     getBaranguys(p,t){
  //       this.api.getBaranguys(p,t)
  //         .map(response => response.json())
  //         .subscribe(res => {
  //           this.baranguys = res;
  //           // console.log(this.baranguys);
  //           this.updateAddress()
  //         },Error=>{
  //           this.global.swalAlertError(Error);
  //         });
  //     }
  //     updateAddress() {
  //        if(this.selectedProvince 
  //         && this.selectedTownCity 
  //         && this.selectedBaranguy){
  //             this.fullAddress = this.selectedBaranguy + ', ' + 
  //             this.selectedTownCity + ', ' + 
  //             this.selectedProvince
  //        }else{
  //         this.fullAddress = ''
  //        }
  //     }
}