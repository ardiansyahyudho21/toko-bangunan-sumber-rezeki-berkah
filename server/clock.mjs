// Jakarta has a fixed UTC+07 offset. Keep legacy local-calendar business rules
// deterministic on Workers (UTC) and development computers with other timezones.
export function jakartaDate(NativeDate=globalThis.Date){
  const offset=7*60*60*1000;
  class ShopDate extends NativeDate{
    constructor(...args){
      if(args.length===0)super(NativeDate.now());
      else if(args.length===1)super(args[0]);
      else super(NativeDate.UTC(...args)-offset);
    }
    static now(){return NativeDate.now();}
  }
  for(const field of ['FullYear','Month','Date','Day','Hours','Minutes','Seconds','Milliseconds']){
    ShopDate.prototype['get'+field]=function(){return new NativeDate(this.getTime()+offset)['getUTC'+field]();};
  }
  ShopDate.prototype.getTimezoneOffset=()=>-420;
  for(const field of ['FullYear','Month','Date','Hours','Minutes','Seconds','Milliseconds']){
    ShopDate.prototype['set'+field]=function(...args){const shifted=new NativeDate(this.getTime()+offset);shifted['setUTC'+field](...args);return this.setTime(shifted.getTime()-offset);};
  }
  return ShopDate;
}
