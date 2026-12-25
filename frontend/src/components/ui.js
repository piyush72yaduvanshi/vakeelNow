const status=s=>'<span class="pill '+esc(s)+'">'+esc(s[0].toUpperCase()+s.slice(1))+'</span>';
const brand=()=>'<span class="brand"><span class="mark" aria-hidden="true">V</span>VakeelNow</span>';
const btn=(s,action,variant='',extra='')=>'<button class="btn '+variant+'" type="button" data-action="'+action+'" '+extra+'>'+s+'</button>';
const notice=s=>'<div class="notice">'+esc(s)+'</div>';
const lbl=(s,el)=>'<label>'+s+el+'</label>';
const options=(arr)=>arr.map(x=>'<option>'+esc(x)+'</option>').join('');
const ticketTypes=['Request issue','Privacy concern','Account issue','Other'];
let timer;
function flash(s,err=false){toast.textContent=s;toast.className='toast'+(err?' err':'');clearTimeout(timer);timer=setTimeout(()=>{toast.textContent='';toast.className=''},3500)}
